import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { uploadCatalogProduct } from '../src/catalog.mjs';

const cli = fileURLToPath(new URL('../bin/edge-commerce.mjs', import.meta.url));
const product = {
  sku: 'demo-parent',
  name: 'Demo blender',
  path: '/us_en/products/demo-blender',
  variants: [{ sku: 'demo-black', name: 'Black', options: [{ id: 'color', value: 'Black' }] }],
};
const options = { org: 'demo-org', site: 'demo-site', environment: 'staging' };
const endpoint = `https://api-stage.adobecommerce.live/demo-org/sites/demo-site/catalog${product.path}.json`;
const neverFetch = () => assert.fail('Unexpected request');

async function fixture(t, content = JSON.stringify(product)) {
  const folder = await mkdtemp(path.join(tmpdir(), 'catalog-upload-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const file = path.join(folder, 'product.json');
  await writeFile(file, content);
  return file;
}

test('the catalog upload command plans a create without credentials', async (t) => {
  const file = await fixture(t);
  const stdout = execFileSync(process.execPath, [
    cli,
    'catalog',
    'upload',
    file,
    '--org',
    options.org,
    '--site',
    options.site,
    '--json',
  ]);
  assert.deepEqual(JSON.parse(stdout), {
    version: 1,
    outcome: 'planned',
    method: 'PUT',
    url: endpoint,
    sku: product.sku,
    createOnly: true,
  });
  const dry = await uploadCatalogProduct(file, { ...options, yes: true, dryRun: true }, neverFetch);
  assert.equal(dry.outcome, 'planned');
});

test('upload sends the original product to the selected Commerce API with an atomic create-only condition', async (t) => {
  const file = await fixture(t);
  const result = await uploadCatalogProduct(
    file,
    { ...options, environment: 'production', yes: true, token: 'fake-token' },
    (url, init) => {
      assert.equal(url, endpoint.replace('api-stage.', 'api.'));
      assert.equal(init.method, 'PUT');
      assert.deepEqual(init.headers, {
        Authorization: 'Bearer fake-token',
        'Content-Type': 'application/json',
        'If-None-Match': '*',
      });
      assert.equal(init.redirect, 'error');
      assert.deepEqual(JSON.parse(init.body), product);
      return Response.json(
        { product: { sku: product.sku, path: product.path, status: 200 } },
        { status: 201 },
      );
    },
  );
  assert.equal(result.outcome, 'created');
  assert.equal(result.status, 201);
  assert.doesNotMatch(JSON.stringify(result), /fake-token/);
});

test('invalid files, paths, destinations, and credentials are rejected before sending a request', async (t) => {
  const file = await fixture(t);
  for (const invalid of [
    { org: '..' },
    { site: 'demo/site' },
    { environment: 'https://other.example' },
  ]) {
    await assert.rejects(uploadCatalogProduct(file, { ...options, ...invalid }, neverFetch), {
      code: 'INVALID_INPUT',
    });
  }
  for (const token of [undefined, '', 'Bearer fake-token', 'fake-token\n']) {
    await assert.rejects(uploadCatalogProduct(file, { ...options, yes: true, token }, neverFetch), {
      code: 'INVALID_INPUT',
    });
  }
  for (const input of [
    '{',
    'null',
    '[]',
    JSON.stringify({ ...product, path: '/products/../catalog' }),
    JSON.stringify({ ...product, path: '/products/demo.json' }),
  ]) {
    const invalid = await fixture(t, input);
    await assert.rejects(uploadCatalogProduct(invalid, options, neverFetch), {
      code: 'INVALID_INPUT',
    });
  }
  await assert.rejects(uploadCatalogProduct(`${file}.missing`, options, neverFetch), {
    code: 'INVALID_INPUT',
  });
});

test('upload reports conflicts and failures without exposing API response bodies', async (t) => {
  const file = await fixture(t);
  const args = { ...options, yes: true, token: 'fake-token' };
  for (const [status, code, message] of [
    [412, 'CONFLICT', /Nothing was overwritten/],
    [403, 'OPERATION', /catalog:write/],
    [400, 'OPERATION', /HTTP 400/],
    [201, 'OPERATION', /did not confirm/],
  ]) {
    const record = (error) =>
      error.code === code && message.test(error.message) && !error.message.includes(args.token);
    await assert.rejects(
      uploadCatalogProduct(file, args, () => new Response(args.token, { status })),
      record,
    );
  }
  await assert.rejects(
    uploadCatalogProduct(file, args, () => {
      throw new Error(args.token);
    }),
    { message: /Could not confirm/ },
  );
  await assert.rejects(
    uploadCatalogProduct(file, args, () =>
      Response.json({ product: { ...product, status: 400 } }, { status: 201 }),
    ),
    { message: /did not confirm/ },
  );
});

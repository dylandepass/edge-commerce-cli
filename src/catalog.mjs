import { readFile } from 'node:fs/promises';
import { CliError } from './config.mjs';

const origins = new Map([
  ['staging', 'https://api-stage.adobecommerce.live'],
  ['production', 'https://api.adobecommerce.live'],
]);
const siteId = /^[a-z0-9][a-z0-9-]*$/;
const productPath = /^\/([a-z0-9_]+([-_][a-z0-9_]+)*\/)*[a-z0-9]+(-[a-z0-9]+)*$/;
const nonempty = (value) => typeof value === 'string' && Boolean(value.trim());

async function readProduct(file) {
  let content;
  try {
    content = await readFile(file, 'utf8');
  } catch {
    throw new CliError('INVALID_INPUT', 'Could not read the product file.');
  }

  let product;
  try {
    product = JSON.parse(content);
  } catch {
    throw new CliError('INVALID_INPUT', 'The product file must contain valid JSON.');
  }

  if (!nonempty(product?.sku) || !nonempty(product?.name)) {
    throw new CliError('INVALID_INPUT', 'Expected one Product Bus record with a SKU and name.');
  }

  if (
    typeof product.path !== 'string' ||
    product.path.length > 900 ||
    !productPath.test(product.path) ||
    product.path !== product.path.trim()
  ) {
    throw new CliError(
      'INVALID_INPUT',
      'Expected a lowercase product path such as /products/classic-575.',
    );
  }

  return product;
}

export async function uploadCatalogProduct(
  file,
  { org, site, environment, dryRun, yes, token },
  fetchRequest = globalThis.fetch,
) {
  if (
    ![org, site].every((value) => nonempty(value) && value === value.trim() && siteId.test(value))
  ) {
    throw new CliError('INVALID_INPUT', 'Use lowercase org and site names without slashes.');
  }
  const origin = origins.get(environment);
  if (!origin) throw new CliError('INVALID_INPUT', 'Use staging or production as the environment.');

  const product = await readProduct(file);
  const url = `${origin}/${org}/sites/${site}/catalog${product.path}.json`;
  const plan = {
    version: 1,
    outcome: 'planned',
    method: 'PUT',
    url,
    sku: product.sku,
    createOnly: true,
  };
  if (dryRun || !yes) return plan;

  if (typeof token !== 'string' || !/^[A-Za-z0-9._~+/=-]+$/.test(token) || token !== token.trim()) {
    throw new CliError(
      'INVALID_INPUT',
      'Set EDGE_COMMERCE_TOKEN or supply a valid bearer token with --token.',
    );
  }

  let response;
  try {
    response = await fetchRequest(url, {
      method: plan.method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'If-None-Match': '*',
      },
      body: JSON.stringify(product),
      redirect: 'error',
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new CliError(
      'OPERATION',
      'Could not confirm the upload. Check the target catalog before retrying.',
    );
  }

  if (response.status === 412) {
    throw new CliError(
      'CONFLICT',
      'A product already exists at that path. Nothing was overwritten.',
    );
  }
  if (response.status === 401 || response.status === 403) {
    throw new CliError(
      'OPERATION',
      'Commerce API denied the write. Check the token and its catalog:write permission for this site.',
    );
  }
  if (!response.ok) {
    throw new CliError('OPERATION', `Commerce API rejected the upload (HTTP ${response.status}).`);
  }

  let saved;
  try {
    ({ product: saved } = await response.json());
  } catch {
    // The write may have succeeded even if the receipt could not be read.
  }
  if (
    response.status !== 201 ||
    saved?.path !== product.path ||
    saved.sku !== product.sku ||
    !Number.isInteger(saved.status) ||
    saved.status < 200 ||
    saved.status >= 300
  ) {
    throw new CliError(
      'OPERATION',
      'Commerce API did not confirm product creation. Check the target catalog before retrying.',
    );
  }

  return { ...plan, outcome: 'created', status: response.status };
}

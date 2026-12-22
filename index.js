import { createHash } from 'node:crypto';
import { existsSync, openAsBlob, realpathSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Load environment variables from a `.env` file if it exists.
 * @param {string} [envPath]
 */
export function loadEnv(envPath = join(import.meta.dirname, '.env')) {
  if (existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }
}

/**
 * Read and validate required configuration from environment variables.
 * @param {NodeJS.ProcessEnv} [env]
 */
export function getConfig(env = process.env) {
  const required = ['CLOUDNAME', 'APIKEY', 'APISECRET', 'PATHNAME', 'FILENAME'];
  const missing = required.filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  return {
    cloudName: env.CLOUDNAME,
    apiKey: env.APIKEY,
    apiSecret: env.APISECRET,
    filePath: join(env.PATHNAME, env.FILENAME),
    folder: env.FOLDERNAME || undefined,
  };
}

/**
 * Generate a Cloudinary SHA-1 signature for signed upload parameters.
 * @param {Record<string, string | number | undefined>} params
 * @param {string} apiSecret
 * @returns {string}
 */
export function createSignature(params, apiSecret) {
  const serialized = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');

  return createHash('sha1').update(`${serialized}${apiSecret}`).digest('hex');
}

/**
 * Upload an image file to Cloudinary using native fetch and FormData.
 * @param {object} options
 * @param {string} options.filePath
 * @param {string} options.cloudName
 * @param {string} options.apiKey
 * @param {string} options.apiSecret
 * @param {string} [options.folder]
 * @param {typeof fetch} [options.fetchImpl]
 * @param {number} [options.timestamp]
 * @returns {Promise<string>}
 */
export async function uploadToCloudinary({
  filePath,
  cloudName,
  apiKey,
  apiSecret,
  folder,
  fetchImpl = fetch,
  timestamp = Math.floor(Date.now() / 1000),
}) {
  if (!existsSync(filePath)) {
    throw new Error(`Screenshot file not found: ${filePath}`);
  }

  const signParams = {
    timestamp,
    ...(folder ? { folder } : {}),
  };
  const signature = createSignature(signParams, apiSecret);

  const formData = new FormData();
  const fileBlob = await openAsBlob(filePath);
  formData.append('file', fileBlob, basename(filePath));
  formData.append('api_key', apiKey);
  formData.append('timestamp', String(timestamp));
  formData.append('signature', signature);
  if (folder) {
    formData.append('folder', folder);
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    body: formData,
  });

  const data = await response.json();
  if (!response.ok) {
    const message = data?.error?.message ?? `Upload failed with status ${response.status}`;
    throw new Error(message);
  }

  if (!data?.secure_url) {
    throw new Error('Cloudinary response did not include secure_url');
  }

  return data.secure_url;
}

export async function main() {
  loadEnv();
  const config = getConfig();
  const url = await uploadToCloudinary(config);
  console.log(url);
}

const isDirectRun =
  process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}

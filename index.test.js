import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { createSignature, getConfig, loadEnv, uploadToCloudinary } from './index.js';

describe('createSignature', () => {
  it('signs sorted non-empty parameters with SHA-1', () => {
    const signature = createSignature(
      { timestamp: 1700000000, folder: 'alfred', empty: '', skipped: undefined },
      'my-secret'
    );
    const expected = createHash('sha1')
      .update('folder=alfred&timestamp=1700000000my-secret')
      .digest('hex');

    assert.equal(signature, expected);
  });
});

describe('getConfig', () => {
  it('returns parsed config and joins path cleanly', () => {
    const config = getConfig({
      CLOUDNAME: 'demo',
      APIKEY: 'key123',
      APISECRET: 'secret456',
      PATHNAME: '/tmp/screenshots',
      FILENAME: 'shot.jpg',
      FOLDERNAME: 'alfred',
    });

    assert.deepEqual(config, {
      cloudName: 'demo',
      apiKey: 'key123',
      apiSecret: 'secret456',
      filePath: '/tmp/screenshots/shot.jpg',
      folder: 'alfred',
    });
  });

  it('throws when required environment variables are missing', () => {
    assert.throws(
      () => getConfig({ CLOUDNAME: 'demo' }),
      /Missing required environment variables: APIKEY, APISECRET, PATHNAME, FILENAME/
    );
  });
});

describe('loadEnv', () => {
  it('loads variables from a .env file when present and ignores missing files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'alfredinary-env-'));
    try {
      const envFile = join(dir, '.env');
      writeFileSync(envFile, 'ALFREDINARY_TEST_VAR="hello"\n');
      delete process.env.ALFREDINARY_TEST_VAR;

      loadEnv(envFile);
      assert.equal(process.env.ALFREDINARY_TEST_VAR, 'hello');

      loadEnv(join(dir, 'nonexistent.env'));
    } finally {
      delete process.env.ALFREDINARY_TEST_VAR;
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('uploadToCloudinary', () => {
  it('uploads file via FormData and returns secure_url', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'alfredinary-upload-'));
    try {
      const filePath = join(dir, 'screenshot.jpg');
      writeFileSync(filePath, 'fake-image-bytes');

      let capturedUrl;
      let capturedOptions;
      const fakeFetch = async (url, options) => {
        capturedUrl = url;
        capturedOptions = options;
        return new Response(
          JSON.stringify({ secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/shot.jpg' }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      };

      const url = await uploadToCloudinary({
        filePath,
        cloudName: 'demo',
        apiKey: 'key123',
        apiSecret: 'secret456',
        folder: 'alfred',
        timestamp: 1700000000,
        fetchImpl: fakeFetch,
      });

      assert.equal(url, 'https://res.cloudinary.com/demo/image/upload/v1/shot.jpg');
      assert.equal(capturedUrl, 'https://api.cloudinary.com/v1_1/demo/image/upload');
      assert.equal(capturedOptions.method, 'POST');
      assert.ok(capturedOptions.body instanceof FormData);
      assert.equal(capturedOptions.body.get('api_key'), 'key123');
      assert.equal(capturedOptions.body.get('timestamp'), '1700000000');
      assert.equal(capturedOptions.body.get('folder'), 'alfred');
      assert.equal(
        capturedOptions.body.get('signature'),
        createSignature({ folder: 'alfred', timestamp: 1700000000 }, 'secret456')
      );
      assert.equal(capturedOptions.body.get('file').name, 'screenshot.jpg');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('throws a clear error when Cloudinary returns an error response', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'alfredinary-err-'));
    try {
      const filePath = join(dir, 'screenshot.jpg');
      writeFileSync(filePath, 'fake-image-bytes');

      const fakeFetch = async () =>
        new Response(JSON.stringify({ error: { message: 'Invalid Signature' } }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        });

      await assert.rejects(
        () =>
          uploadToCloudinary({
            filePath,
            cloudName: 'demo',
            apiKey: 'key123',
            apiSecret: 'wrong',
            fetchImpl: fakeFetch,
          }),
        /Invalid Signature/
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('throws when the screenshot file does not exist', async () => {
    await assert.rejects(
      () =>
        uploadToCloudinary({
          filePath: '/nonexistent/path/screenshot.jpg',
          cloudName: 'demo',
          apiKey: 'key123',
          apiSecret: 'secret456',
        }),
      /Screenshot file not found/
    );
  });
});

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const origin = 'https://www.reisun.cn';
const target = `${origin}/ai/products`;
const key = 'Synthetic-Key-2026';
const candidates = {
  verification: new URL('../src/utils/search-verification.ts', import.meta.url),
  indexnow: new URL('../scripts/indexnow.mjs', import.meta.url),
};

async function load(name) {
  return import(candidates[name]).catch((error) => {
    if (error.code === 'ERR_MODULE_NOT_FOUND') assert.fail(`Missing ${name} implementation`);
    throw error;
  });
}

function fixture(t) {
  const dir = mkdtempSync(join(process.env.SEO_TEST_TEMP || tmpdir(), 'seo-operations-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const manifest = join(dir, 'release.json');
  writeFileSync(manifest, JSON.stringify({ schema_version: 1, origin, indexable_urls: [`${origin}/`, target] }));
  const outputPath = join(dir, 'dist');
  mkdirSync(outputPath);
  return { dir, manifest, outputPath, output: pathToFileURL(`${outputPath}/`) };
}

test('production verification emits only configured meta tags, in provider order', async () => {
  const { verificationMeta } = await load('verification');
  const env = {
    GOOGLE_SITE_VERIFICATION: '  real-format_1 ',
    BING_SITE_VERIFICATION: 'ABC123',
    BAIDU_SITE_VERIFICATION: 'codeva-123',
  };
  assert.deepEqual(verificationMeta({}, true), []);
  assert.deepEqual(verificationMeta(env, false), []);
  assert.deepEqual(verificationMeta(env, true), [
    { name: 'google-site-verification', content: 'real-format_1' },
    { name: 'msvalidate.01', content: 'ABC123' },
    { name: 'baidu-site-verification', content: 'codeva-123' },
  ]);
  assert.throws(() => verificationMeta({ GOOGLE_SITE_VERIFICATION: '<meta>' }, true), /GOOGLE_SITE_VERIFICATION/);
});

test('build copies exact configured provider bytes and emits only a configured IndexNow key file', async (t) => {
  const { verificationFiles, writeVerificationFiles } = await load('verification');
  const { dir, output, outputPath } = fixture(t);
  const files = {
    GOOGLE_VERIFICATION_FILE: 'google0123456789abcdef.html',
    BING_VERIFICATION_FILE: 'BingSiteAuth.xml',
    BAIDU_VERIFICATION_FILE: 'baidu_verify_codeva-fixture.html',
  };
  const env = { INDEXNOW_KEY: key };
  const bytes = {
    GOOGLE_VERIFICATION_FILE: 'google-site-verification: google0123456789abcdef.html\r\n',
    BING_VERIFICATION_FILE: '<?xml version="1.0"?>\r\n<users><user>ABC123</user></users>\r\n',
    BAIDU_VERIFICATION_FILE: '0123456789abcdef0123456789abcdef\r\n',
  };
  for (const [name, file] of Object.entries(files)) {
    env[name] = join(dir, file);
    writeFileSync(env[name], bytes[name]);
  }
  assert.deepEqual(verificationFiles(env, false), []);
  assert.deepEqual(
    verificationFiles(env, true).map(({ filename }) => filename),
    [...Object.values(files), `${key}.txt`]
  );
  writeVerificationFiles(output, {}, true);
  writeVerificationFiles(output, env, false);
  assert.deepEqual(readdirSync(outputPath), []);
  writeVerificationFiles(output, env, true);
  for (const [name, file] of Object.entries(files))
    assert.deepEqual(readFileSync(join(outputPath, file)), Buffer.from(bytes[name]));
  assert.equal(readFileSync(join(outputPath, `${key}.txt`), 'utf8'), key);
  assert.throws(() => writeVerificationFiles(output, env, true), /verification file/i);
  assert.throws(
    () => writeVerificationFiles(output, { GOOGLE_VERIFICATION_FILE: join(dir, 'index.html') }, true),
    /GOOGLE_VERIFICATION_FILE/
  );
  assert.throws(() => writeVerificationFiles(output, { INDEXNOW_KEY: '../not-a-key' }, true), /INDEXNOW_KEY/);
  writeFileSync(env.GOOGLE_VERIFICATION_FILE, 'google-site-verification: google0000000000000000.html');
  assert.throws(() => verificationFiles(env, true), /GOOGLE_VERIFICATION_FILE/);
  writeFileSync(env.GOOGLE_VERIFICATION_FILE, '<script>synthetic active content</script>');
  assert.throws(() => verificationFiles(env, true), /GOOGLE_VERIFICATION_FILE/);
  writeFileSync(env.GOOGLE_VERIFICATION_FILE, bytes.GOOGLE_VERIFICATION_FILE);
  writeFileSync(env.BAIDU_VERIFICATION_FILE, '<meta content="not-a-passive-token">');
  assert.throws(() => verificationFiles(env, true), /BAIDU_VERIFICATION_FILE/);
  writeFileSync(env.BAIDU_VERIFICATION_FILE, 'codeva-fixture\r\n');
  assert.equal(Buffer.from(verificationFiles(env, true)[2].content).toString(), 'codeva-fixture\r\n');
  writeFileSync(env.BING_VERIFICATION_FILE, '<!DOCTYPE users><users><user>ABC123</user></users>');
  assert.throws(() => verificationFiles(env, true), /BING_VERIFICATION_FILE/);
});

test('IndexNow dry run validates and deduplicates manifest canonical URLs without using transport', async (t) => {
  const { runIndexNow } = await load('indexnow');
  const { manifest } = fixture(t);
  const offline = () => assert.fail('Dry run reached transport');
  const args = ['--manifest', manifest, target];
  assert.deepEqual(
    await runIndexNow([...args, target], { INDEXNOW_ENABLE: '1', SITE_ENV: 'production', INDEXNOW_KEY: key }, offline),
    {
      mode: 'dry-run',
      host: 'www.reisun.cn',
      urls: [target],
    }
  );
  for (const bad of [
    `${target}?private`,
    `${target}#`,
    `${target}/`,
    `${origin}/ai/private`,
    'https://reisun.cn/ai/products',
    'https://www.reisun.cn.attacker.invalid/ai/products',
  ]) {
    await assert.rejects(runIndexNow(['--manifest', manifest, bad], {}, offline), /canonical release URL/);
  }
  writeFileSync(manifest, JSON.stringify({ origin, schema_version: 1, indexable_urls: [] }));
  await assert.rejects(runIndexNow(args, {}, offline), /production release manifest/);
});

test('IndexNow live mode requires the second opt-in, production context, and a valid key before fetch', async (t) => {
  const { runIndexNow } = await load('indexnow');
  const { manifest } = fixture(t);
  const args = ['--manifest', manifest, '--submit', target];
  const offline = () => assert.fail('Denied input reached transport');
  await assert.rejects(runIndexNow(args, { SITE_ENV: 'production', INDEXNOW_KEY: key }, offline), /opt-in/);
  await assert.rejects(
    runIndexNow(args, { SITE_ENV: 'preview', INDEXNOW_ENABLE: '1', INDEXNOW_KEY: key }, offline),
    /production/
  );
  await assert.rejects(
    runIndexNow(
      args,
      { SITE_ENV: 'production', INDEXNOW_ENABLE: '1', INDEXNOW_KEY: key, VERCEL_ENV: 'preview' },
      offline
    ),
    /production/
  );
  await assert.rejects(runIndexNow(args, { SITE_ENV: 'production', INDEXNOW_ENABLE: '1' }, offline), /INDEXNOW_KEY/);
});

test('IndexNow opt-in constructs one bounded JSON POST; 202 is pending and HTTP errors are not retried', async (t) => {
  const { runIndexNow } = await load('indexnow');
  const { manifest } = fixture(t);
  const args = ['--manifest', manifest, '--submit', target, target];
  const env = { INDEXNOW_ENABLE: '1', SITE_ENV: 'production', INDEXNOW_KEY: key };
  let calls = 0;
  async function transport(url, request) {
    calls += 1;
    assert.equal(url, 'https://api.indexnow.org/indexnow');
    assert.equal(request.method, 'POST');
    assert.equal(request.redirect, 'error');
    assert.ok(request.signal instanceof AbortSignal);
    assert.deepEqual(JSON.parse(request.body), { host: 'www.reisun.cn', key, urlList: [target] });
    return new Response(null, { status: calls === 1 ? 202 : 429 });
  }
  assert.deepEqual(await runIndexNow(args, env, transport), {
    mode: 'submitted',
    status: 202,
    keyVerificationPending: true,
    count: 1,
  });
  await assert.rejects(runIndexNow(args, env, transport), /HTTP 429/);
  assert.equal(calls, 2);
});

test('IndexNow CLI dry run is network-free even with live opt-in set', async (t) => {
  await load('indexnow');
  const { manifest } = fixture(t);
  const result = spawnSync(process.execPath, [fileURLToPath(candidates.indexnow), '--manifest', manifest, target], {
    encoding: 'utf8',
    env: { ...process.env, INDEXNOW_ENABLE: '1', SITE_ENV: 'production', INDEXNOW_KEY: key },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.deepEqual(JSON.parse(result.stdout), { mode: 'dry-run', host: 'www.reisun.cn', urls: [target] });
});

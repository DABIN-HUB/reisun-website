import { closeSync, fstatSync, openSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { isProductionSearchBuild } from '../src/utils/indexing.ts';
import { indexNowKey } from '../src/utils/search-verification.ts';

const origin = 'https://www.reisun.cn';
const host = 'www.reisun.cn';
const endpoint = 'https://api.indexnow.org/indexnow';
const usage = 'Usage: node scripts/indexnow.mjs --manifest RELEASE.json [--submit] URL [URL ...]';

function isCanonical(value) {
  if (typeof value !== 'string' || !value.startsWith(`${origin}/`) || /[?#\\]/.test(value)) return false;
  const url = URL.parse(value);
  return url?.origin === origin && url.href === value && !url.pathname.includes('//');
}

function releaseUrls(path) {
  try {
    const fd = openSync(path, 'r');
    let manifest;
    try {
      const stats = fstatSync(fd);
      if (!stats.isFile() || stats.size > 16 * 1024 * 1024) throw new Error();
      manifest = JSON.parse(readFileSync(fd, 'utf8'));
    } finally {
      closeSync(fd);
    }
    const { schema_version: schema, origin: releaseOrigin, indexable_urls: urls } = manifest;
    if (
      schema !== 1 ||
      releaseOrigin !== origin ||
      !Array.isArray(urls) ||
      urls.length > 20000 ||
      !urls.includes(`${origin}/`) ||
      !urls.every(isCanonical)
    )
      throw new Error();
    const selected = new Set(urls);
    if (selected.size !== urls.length) throw new Error();
    return selected;
  } catch {
    throw new Error('Expected a trusted local production release manifest.');
  }
}

export async function runIndexNow(args, environment = process.env, transport = globalThis.fetch) {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: {
        manifest: { type: 'string' },
        submit: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch {
    throw new Error(usage);
  }
  const { values, positionals } = parsed;
  if (values.help) return { help: usage };
  if (!values.manifest || !positionals.length) throw new Error(usage);
  if (values.submit && environment.INDEXNOW_ENABLE !== '1')
    throw new Error('Live submission needs INDEXNOW_ENABLE=1 opt-in.');
  if (
    values.submit &&
    (environment.SITE_ENV !== 'production' || !isProductionSearchBuild(true, 'production', environment))
  ) {
    throw new Error('Live submission is limited to an explicitly selected production context.');
  }
  const approved = releaseUrls(values.manifest);
  const urls = [...new Set(positionals)];
  if (urls.length > 10000) throw new Error('IndexNow allows at most 10000 distinct URLs per submission.');
  if (!urls.every((url) => isCanonical(url) && approved.has(url)))
    throw new Error('Each input must be an exact canonical release URL.');
  if (!values.submit) return { mode: 'dry-run', host, urls };

  const key = indexNowKey(environment);
  if (!key) throw new Error('Live submission requires a configured INDEXNOW_KEY.');
  let response;
  try {
    response = await transport(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key, urlList: urls }),
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error('IndexNow transport failed; submission state is unknown. No retry was attempted.');
  }
  if (response.body) await response.body.cancel().catch(() => {});
  if (response.status !== 200 && response.status !== 202) throw new Error(`IndexNow returned HTTP ${response.status}.`);
  return {
    mode: 'submitted',
    status: response.status,
    keyVerificationPending: response.status === 202,
    count: urls.length,
  };
}

if (import.meta.main) {
  try {
    const result = await runIndexNow(process.argv.slice(2));
    console.log(result.help ?? JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

import { lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

type Environment = Readonly<Record<string, string | undefined>>;

const metaNames = {
  GOOGLE_SITE_VERIFICATION: 'google-site-verification',
  BING_SITE_VERIFICATION: 'msvalidate.01',
  BAIDU_SITE_VERIFICATION: 'baidu-site-verification',
} as const;

const googleFile = /^google[A-Za-z0-9]{8,128}\.html$/;
const baiduFile = /^baidu_verify_([A-Za-z0-9_-]{1,128})\.html$/;
const bingFile = 'BingSiteAuth.xml';
const keyPattern = /^[A-Za-z0-9-]{8,128}$/;
const fileLimit = 4096;

export function verificationMeta(environment: Environment, enabled: boolean) {
  if (!enabled) return [];
  return Object.entries(metaNames).flatMap(([variable, name]) => {
    const content = environment[variable]?.trim();
    if (!content) return [];
    if (!/^[A-Za-z0-9_-]{1,256}$/.test(content)) throw new Error(`Invalid ${variable} content token.`);
    return [{ name, content }];
  });
}

export function indexNowKey(environment: Environment): string | undefined {
  const key = environment.INDEXNOW_KEY;
  if (!key) return undefined;
  if (!keyPattern.test(key) || key.length !== key.trim().length) throw new Error('Invalid INDEXNOW_KEY.');
  return key;
}

/** Admit only passive, filename-bound root HTML payloads and the narrow Bing XML/key formats. */
export function validateVerificationFile(filename: string, content: Uint8Array): boolean {
  if (!content.length || content.length > fileLimit || /[^\x21-\x7e]/.test(filename)) return false;
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(content);
  } catch {
    return false;
  }
  const token = text.replace(/^[\t\n\r ]+|[\t\n\r ]+$/g, '');
  if (googleFile.test(filename)) return token === `google-site-verification: ${filename}`;
  const baidu = baiduFile.exec(filename);
  if (baidu) return token === baidu[1] || /^[A-Fa-f0-9]{32}$/.test(token);
  if (filename === bingFile) {
    return /^(?:<\?xml version="1\.0"(?: encoding="[Uu][Tt][Ff]-8")?\?>[\t\n\r ]*)?<users>[\t\n\r ]*<user>[A-Za-z0-9]{1,128}<\/user>[\t\n\r ]*<\/users>$/.test(
      token
    );
  }
  const key = filename.slice(0, -4);
  return filename.endsWith('.txt') && keyPattern.test(key) && Buffer.from(content).equals(Buffer.from(key, 'ascii'));
}

export function verificationFiles(
  environment: Environment,
  enabled: boolean
): { filename: string; content: Uint8Array }[] {
  if (!enabled) return [];
  const sources = [
    ['GOOGLE_VERIFICATION_FILE', (name: string) => googleFile.test(name)],
    ['BING_VERIFICATION_FILE', (name: string) => name === bingFile],
    ['BAIDU_VERIFICATION_FILE', (name: string) => baiduFile.test(name)],
  ] as const;
  const files = [];
  for (const [variable, matches] of sources) {
    const source = environment[variable];
    if (!source) continue;
    const filename = basename(source);
    try {
      const stats = lstatSync(source);
      if (!matches(filename) || !stats.isFile() || stats.size > fileLimit) throw new Error();
      const content = readFileSync(source);
      if (!validateVerificationFile(filename, content)) throw new Error();
      files.push({ filename, content });
    } catch {
      throw new Error(`Invalid ${variable} verification file; use the original provider download.`);
    }
  }
  const key = indexNowKey(environment);
  if (key) files.push({ filename: `${key}.txt`, content: Buffer.from(key, 'ascii') });
  return files;
}

/** Output directory is the fresh, privately managed Astro build directory (with a trailing slash). */
export function writeVerificationFiles(directory: URL, environment: Environment, enabled: boolean): void {
  for (const { filename, content } of verificationFiles(environment, enabled)) {
    try {
      writeFileSync(new URL(filename, directory), content, { flag: 'wx' });
    } catch {
      throw new Error('Cannot publish verification file; use a fresh output directory with no name collisions.');
    }
  }
}

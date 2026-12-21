import { readFileSync } from 'node:fs';
import { timestamp, validateCatalog } from './schema.ts';

export const catalogFile = new URL('../../data/catalog/catalog.json', import.meta.url);
export const getBuildTime = (value = process.env.CATALOG_BUILD_TIME) =>
  value ? new Date(timestamp.parse(value)) : new Date();
export const readCatalog = (now: Date, path: URL | string = catalogFile) =>
  validateCatalog(JSON.parse(readFileSync(path, 'utf8')), now, String(path));

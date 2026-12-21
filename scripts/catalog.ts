import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { columns, mergeBatch, type Table } from '../src/utils/catalog/csv.ts';
import { catalogFile, getBuildTime, readCatalog } from '../src/utils/catalog/catalog.ts';

const [operation, directory, mode, ...rest] = process.argv.slice(2);
const usage = 'catalog validate | catalog import <CSV目录> --dry-run|--apply';
try {
  if (operation === '--help' || operation === undefined || (operation === 'import' && directory === '--help' && !mode))
    console.log(usage);
  else if (operation === 'validate' && !directory) {
    const c = readCatalog(getBuildTime());
    console.log(JSON.stringify(Object.fromEntries(Object.entries(c).map(([key, value]) => [key, value.length]))));
  } else if (operation === 'import' && directory && ['--dry-run', '--apply'].includes(mode) && !rest.length) {
    const now = getBuildTime();
    const before = readFileSync(catalogFile);
    const current = readCatalog(now);
    const batch: Partial<Record<Table, string>> = {};
    for (const key of Object.keys(columns) as Table[]) {
      const path = join(directory, `${key}.csv`);
      if (existsSync(path)) batch[key] = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path));
    }
    if (!Object.keys(batch).length) throw new Error('未找到模板 CSV');
    const { catalog, changes } = mergeBatch(current, batch, now);
    const material = changes.some((row) => row.action !== 'older quote skipped');
    if (mode === '--apply' && material) {
      const path = fileURLToPath(catalogFile);
      const lock = `${path}.import.lock`;
      writeFileSync(lock, '', { flag: 'wx' });
      const next = `${path}.${process.pid}.tmp`;
      try {
        if (!before.equals(readFileSync(catalogFile))) throw new Error('目录被其他任务更新，重新预检');
        writeFileSync(next, `${JSON.stringify(catalog, null, 2)}\n`, { flag: 'wx' });
        renameSync(next, path);
      } finally {
        rmSync(next, { force: true });
        rmSync(lock);
      }
    }
    console.log(JSON.stringify({ mode, applied: mode === '--apply' && material, changes }, null, 2));
  } else throw new Error(usage);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}

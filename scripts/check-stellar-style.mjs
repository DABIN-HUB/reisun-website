import { spawnSync, execFileSync } from 'node:child_process';
const base = '2e6366c5760c29073bf76f33c7028c4607fb0964';
const list = (args) => execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean);
const files = [
  ...new Set([
    ...list(['diff', '--name-only', '--diff-filter=ACM', '-z', base]),
    ...list(['ls-files', '--others', '--exclude-standard', '-z']),
  ]),
];
if (files.length) {
  const result = spawnSync(
    process.execPath,
    ['node_modules/prettier/bin/prettier.cjs', '--check', '--ignore-unknown', '--', ...files],
    { stdio: 'inherit' }
  );
  process.exitCode = result.status ?? 1;
}

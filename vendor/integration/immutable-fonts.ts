import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';

// Astro hashes the remote URL, but Fontsource's @latest can change bytes at that URL.
// Shared _astro assets must stay immutable for cached pages and rollback releases.
export default function immutableFonts(): AstroIntegration {
  return {
    name: 'immutable-fonts',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const root = fileURLToPath(dir);
        const prefix = '_astro/fonts/';
        const fonts = path.join(root, prefix);
        if (!fs.existsSync(fonts)) return;

        const replacements = new Map<string, string>();
        for (const name of fs.readdirSync(fonts)) {
          if (!name.endsWith('.woff2')) continue;
          const digest = createHash('sha256')
            .update(fs.readFileSync(path.join(fonts, name)))
            .digest('hex');
          const target = `${digest}.woff2`;
          if (name !== target) replacements.set(prefix + name, prefix + target);
        }
        if (!replacements.size) return;

        // <Font> emits both the preload and @font-face inline. Never rewrite hashed bundles.
        for (const file of fs.readdirSync(root, { recursive: true, encoding: 'utf8' })) {
          if (!/\.(html|css|js|mjs)$/.test(file)) continue;
          const output = path.join(root, file);
          const original = fs.readFileSync(output, 'utf8');
          let updated = original;
          for (const [source, target] of replacements) updated = updated.replaceAll(source, target);
          if (updated === original) continue;
          if (!file.endsWith('.html')) throw new Error(`Unexpected external font reference in ${file}`);
          fs.writeFileSync(output, updated);
        }
        for (const [source, target] of replacements) fs.renameSync(path.join(root, source), path.join(root, target));
      },
    },
  };
}

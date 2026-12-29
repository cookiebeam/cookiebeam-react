// Builds the package: ESM (dist/esm) and CommonJS (dist/cjs), each with .d.ts.
// Finds TypeScript the way Node does: the repository root's install, or this
// folder's own in the public repository.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');

rmSync(join(pkgDir, 'dist'), { recursive: true, force: true });
for (const project of ['tsconfig.build.json', 'tsconfig.cjs.json']) {
  execFileSync(process.execPath, [tsc, '-p', join(pkgDir, project)], { stdio: 'inherit' });
}
// The package is "type": "module"; mark the CommonJS tree so Node and
// TypeScript read dist/cjs/*.js and *.d.ts as CommonJS.
mkdirSync(join(pkgDir, 'dist', 'cjs'), { recursive: true });
writeFileSync(join(pkgDir, 'dist', 'cjs', 'package.json'), `${JSON.stringify({ type: 'commonjs' }, null, 2)}\n`);

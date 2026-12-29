// Packs the package the way `npm publish` would, installs the tarball into a
// throwaway consumer project, and checks it from the outside:
//   1. the tarball holds every file the package.json entry points name;
//   2. consumer-fixture/ type-checks against it with bundler resolution
//      (Next.js, Vite) and with NodeNext (ESM "import" and CommonJS "require");
//   3. both builds load in plain Node without a DOM (SSR import safety).
// Run the build first. React, @types/react and TypeScript
// are found the way Node finds them: the repository root's install, or this
// folder's own in the public repository.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const { resolve } = createRequire(import.meta.url);
const packageDir = (name) => dirname(resolve(`${name}/package.json`));
const tsc = resolve('typescript/bin/tsc');
const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));

if (!existsSync(join(pkgDir, 'dist', 'esm', 'index.d.ts')) || !existsSync(join(pkgDir, 'dist', 'cjs', 'index.d.ts'))) {
  console.error('dist/ is missing: run the build first.');
  process.exit(1);
}

const work = mkdtempSync(join(tmpdir(), 'cookiebeam-react-consumer-'));
let failed = false;
const fail = (message) => {
  console.error(`FAIL ${message}`);
  failed = true;
};

try {
  // 1. Pack (no prepack rebuild: we check the build that was just made).
  const packOut = execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', work], {
    cwd: pkgDir,
    encoding: 'utf8',
  });
  const [packInfo] = JSON.parse(packOut);
  const packed = new Set(packInfo.files.map((file) => file.path));
  const targets = [pkg.main, pkg.module, pkg.types];
  const collect = (node) => {
    if (typeof node === 'string') targets.push(node);
    else if (node && typeof node === 'object') Object.values(node).forEach(collect);
  };
  collect(pkg.exports);
  for (const target of new Set(targets)) {
    const path = target.replace(/^\.\//, '');
    if (!packed.has(path)) fail(`tarball is missing ${path} (named in package.json)`);
  }
  for (const path of packed) {
    if (path.startsWith('consumer-fixture/') || path.startsWith('scripts/') || path.startsWith('react/')) {
      fail(`tarball should not contain ${path}`);
    }
  }
  if (!failed) console.log(`ok   tarball ${packInfo.filename}: ${packed.size} files, every entry point present`);

  // Install the tarball as node_modules/@cookiebeam/react.
  const installDir = join(work, 'node_modules', '@cookiebeam', 'react');
  mkdirSync(installDir, { recursive: true });
  execFileSync('tar', ['-xzf', join(work, packInfo.filename), '-C', installDir, '--strip-components=1']);
  symlinkSync(packageDir('react'), join(work, 'node_modules', 'react'), 'dir');
  mkdirSync(join(work, 'node_modules', '@types'), { recursive: true });
  symlinkSync(packageDir('@types/react'), join(work, 'node_modules', '@types', 'react'), 'dir');

  // 2. Type-check the fixture from the consumer project.
  const fixtureDir = join(work, 'app');
  cpSync(join(pkgDir, 'consumer-fixture'), fixtureDir, { recursive: true });
  for (const project of readdirSync(fixtureDir).filter((name) => /^tsconfig\..+\.json$/.test(name))) {
    try {
      execFileSync(process.execPath, [tsc, '-p', join(fixtureDir, project)], { stdio: 'inherit' });
      console.log(`ok   tsc consumer-fixture/${project}`);
    } catch {
      fail(`tsc consumer-fixture/${project}`);
    }
  }

  // 3. Load both builds in Node (no window, no document).
  const probes = [
    ['ESM import', ['--input-type=module', '-e', "const m = await import('@cookiebeam/react'); if (typeof m.useConsent !== 'function' || typeof m.CookieBeamScript !== 'function') process.exit(1);"]],
    ['CJS require', ['-e', "const m = require('@cookiebeam/react'); if (typeof m.useConsent !== 'function' || typeof m.CookieBeamScript !== 'function') process.exit(1);"]],
  ];
  for (const [label, args] of probes) {
    try {
      execFileSync(process.execPath, args, { cwd: fixtureDir, stdio: 'inherit' });
      console.log(`ok   node ${label}`);
    } catch {
      fail(`node ${label}`);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const SRC_ASSETS_DIR = path.join(ROOT_DIR, 'src', 'assets');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const REQUIRED_FILES = [
  path.join(PUBLIC_DIR, 'index.html'),
  path.join(PUBLIC_DIR, 'styles.css'),
  path.join(PUBLIC_DIR, 'runway.js'),
  path.join(ROOT_DIR, 'server.js'),
  path.join(ROOT_DIR, 'api', 'index.js'),
];

function shouldSkipPublicEntry(relPath) {
  const normalized = relPath.split(path.sep).join('/');
  if (/\.test\.js$/i.test(normalized)) return true;
  if (normalized === 'assets/aistudio' || normalized.startsWith('assets/aistudio/')) return true;
  return false;
}

function copyFilteredDir(srcDir, destDir, baseRel = '', filterFn = null) {
  if (!fs.existsSync(srcDir)) return 0;
  fs.mkdirSync(destDir, { recursive: true });
  let count = 0;

  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const relPath = baseRel ? path.join(baseRel, entry.name) : entry.name;
    if (filterFn && filterFn(relPath, entry)) {
      continue;
    }

    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      count += copyFilteredDir(srcPath, destPath, relPath, filterFn);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
      count += 1;
    }
  }
  return count;
}

export function buildStaticBundle() {
  for (const reqFile of REQUIRED_FILES) {
    if (!fs.existsSync(reqFile)) {
      throw new Error(`Missing required build input: ${path.relative(ROOT_DIR, reqFile)}`);
    }
  }

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  const publicCount = copyFilteredDir(PUBLIC_DIR, DIST_DIR, '', shouldSkipPublicEntry);
  const srcAssetsCount = copyFilteredDir(
    SRC_ASSETS_DIR,
    path.join(DIST_DIR, 'src', 'assets'),
    '',
    null
  );

  const totalFiles = publicCount + srcAssetsCount;
  console.log(`Static build verified: ${totalFiles} files emitted to dist/`);
  return { distDir: DIST_DIR, publicCount, srcAssetsCount, totalFiles };
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  buildStaticBundle();
}

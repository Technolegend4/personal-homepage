// persona-worker/build.js
// 把 src/system-prompt.js + src/index.js 合并成 dist/worker.js（单文件模块）。
// 用法：在 persona-worker/ 目录下执行 `node build.js`
// 不依赖第三方包；不做压缩，方便人审。

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SRC_DIR = path.join(ROOT, 'src');
const DIST_FILE = path.join(ROOT, 'dist', 'worker.js');

function read(p) { return fs.readFileSync(p, 'utf8'); }

const promptSrc = read(path.join(SRC_DIR, 'system-prompt.js'));
const indexSrc  = read(path.join(SRC_DIR, 'index.js'));

// 从 system-prompt.js 抽出 `export const SYSTEM_PROMPT = \`...\`;`
const promptMatch = promptSrc.match(/export const SYSTEM_PROMPT = `[\s\S]*?`;/);
if (!promptMatch) {
  console.error('[FAIL] 没在 src/system-prompt.js 里找到 SYSTEM_PROMPT');
  process.exit(1);
}
// 把 `export ` 去掉
const promptDecl = promptMatch[0].replace(/^export\s+/, '');

// 去掉 index.js 里的 import 行（用空行替换，保持结构整齐）
const importLine = "import { SYSTEM_PROMPT } from './system-prompt.js';";
if (!indexSrc.includes(importLine)) {
  console.error('[FAIL] src/index.js 顶部没找到预期 import 行，请检查');
  process.exit(1);
}
const indexNoImport = indexSrc.replace(importLine, '/* import inlined above */');

const header =
`// persona-worker :: single-file bundle (for direct Cloudflare API upload)
// Source: src/system-prompt.js + src/index.js merged; import inlined.
// Do NOT hand-edit \u2014 regenerate from src/ via: node build.js
//
`;

const out = header + promptDecl + '\n\n' + indexNoImport;

fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
fs.writeFileSync(DIST_FILE, out, 'utf8');

const lines = out.split('\n').length;
const bytes = Buffer.byteLength(out, 'utf8');
console.log(`[OK] ${path.relative(ROOT, DIST_FILE)}  ${lines} lines, ${bytes} bytes`);

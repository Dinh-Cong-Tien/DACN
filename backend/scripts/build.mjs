/**
 * Đóng gói backend thành 1 file JS (dist/server.cjs) để chạy bằng `node` thuần trên máy chủ:
 * không còn biên dịch TypeScript lúc chạy (tsx) → khởi động nhanh hơn, tốn ít RAM hơn (Render Free 512 MB).
 * - Gộp code src/ + @toeic-vstep/shared (package chỉ có mã TS); mọi package khác trong node_modules để nguyên (external).
 * - __dirname trong từng file nguồn được giữ đúng thư mục gốc của file đó (uploads/, assets/, content/ tính tương đối từ đây).
 *   node scripts/build.mjs   →   node --max-old-space-size=384 dist/server.cjs
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const external = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).filter((d) => !d.startsWith('@toeic-vstep/'));

/** __dirname của file nguồn → đường dẫn lúc chạy, tính từ thư mục backend (dist/..) */
const keepDirname = {
  name: 'keep-dirname',
  setup(b) {
    b.onLoad({ filter: /[\\/]src[\\/].*\.ts$/ }, async (args) => {
      const src = await fs.promises.readFile(args.path, 'utf8');
      if (!/\b__dirname\b/.test(src)) return undefined;
      const rel = path.relative(ROOT, path.dirname(args.path)).split(path.sep).join('/');
      return { contents: src.replace(/\b__dirname\b/g, `__srcDir(${JSON.stringify(rel)})`), loader: 'ts' };
    });
  },
};

await build({
  entryPoints: [path.join(ROOT, 'src/app/server.ts')],
  outfile: path.join(ROOT, 'dist/server.cjs'),
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  sourcemap: true,
  external,
  tsconfig: path.join(ROOT, 'tsconfig.json'),
  banner: { js: "const __srcDir = (r) => require('node:path').join(__dirname, '..', r);" },
  plugins: [keepDirname],
  logLevel: 'info',
});

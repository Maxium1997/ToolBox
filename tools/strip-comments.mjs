// 部署前把要送到瀏覽器的 HTML／JS／CSS 去掉註解與多餘空白，原始碼保持不變。
// 用法：node tools/strip-comments.mjs <來源資料夾> <輸出資料夾>
// 第三方函式庫（路徑含 /vendor/）與其他檔案原樣複製。
import { transform } from "esbuild";
import { cp, readFile, writeFile, readdir, rm } from "node:fs/promises";
import { join, extname, relative, sep } from "node:path";

const [src, out] = process.argv.slice(2);
if (!src || !out) {
  console.error("用法：node tools/strip-comments.mjs <來源> <輸出>");
  process.exit(1);
}

const JS_OPTS = { minifyWhitespace: true, minifySyntax: true, legalComments: "none", charset: "utf8" };

async function js(code, loader = "js") {
  return (await transform(code, { ...JS_OPTS, loader })).code;
}

// 只處理 <script>／<style> 之外的 HTML 註解；行內程式交給 esbuild
async function html(text) {
  const parts = [];
  const re = /(<script\b[^>]*>)([\s\S]*?)(<\/script>)|(<style\b[^>]*>)([\s\S]*?)(<\/style>)|<!--[\s\S]*?-->/gi;
  let last = 0;
  for (const m of text.matchAll(re)) {
    parts.push(text.slice(last, m.index));
    last = m.index + m[0].length;
    if (m[1] !== undefined) {
      const type = (m[1].match(/\btype\s*=\s*["']?([^"'\s>]+)/i) || [])[1];
      const isJs = !type || /^(module|text\/javascript|application\/javascript)$/i.test(type);
      parts.push(m[1] + (isJs && m[2].trim() ? (await js(m[2])).trim() : m[2]) + m[3]);
    } else if (m[4] !== undefined) {
      parts.push(m[4] + (m[5].trim() ? (await js(m[5], "css")).trim() : m[5]) + m[6]);
    }
    // 其餘是 HTML 註解：直接丟掉
  }
  parts.push(text.slice(last));
  return parts.join("");
}

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

if (out !== src) {
  await rm(out, { recursive: true, force: true });
  await cp(src, out, { recursive: true });
}
let n = 0;
for await (const file of walk(out)) {
  const rel = relative(out, file).split(sep).join("/");
  if (rel.split("/").includes("vendor")) continue;
  const ext = extname(file).toLowerCase();
  if (![".html", ".js", ".mjs", ".css"].includes(ext)) continue;
  const text = await readFile(file, "utf8");
  const result = ext === ".html" ? await html(text) : await js(text, ext === ".css" ? "css" : "js");
  await writeFile(file, result);
  n++;
}
console.log(`已去除註解：${n} 個檔案 → ${out}`);

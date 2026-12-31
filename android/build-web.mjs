// 손님 화면을 앱 안에 넣을 파일로 묶는다. 가격표는 공개 저장소에 올리지 않으므로 파일 위치를 받는다.
// 쓰는 법: node android/build-web.mjs 가격표.json [https://서버주소]
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import { APP_NAME } from "../app/lib/helper/brand.js";
import { checkTable } from "../app/lib/helper/calc.js";

const [file, server = ""] = process.argv.slice(2);
if (!file) throw new Error("가격표 파일을 적어주세요.");
if (server && !/^https:\/\/[^/]+$/.test(server)) throw new Error("서버 주소는 https://이름 까지만 적어주세요.");
const { table, errors } = checkTable(JSON.parse(readFileSync(file, "utf8")));
if (errors.length) throw new Error(`가격표를 고쳐주세요: ${errors.join(", ")}`);

const out = new URL("./app/src/main/assets/www/", import.meta.url).pathname;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
await build({
  entryPoints: { app: new URL("./web/main.jsx", import.meta.url).pathname }, outdir: out,
  bundle: true, minify: true, format: "iife", target: "chrome105", jsx: "automatic", loader: { ".js": "jsx" }, logLevel: "warning",
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_HELPER_API": JSON.stringify(server) },
});
writeFileSync(`${out}prices.js`, `globalThis.HELPER_PRICES=${JSON.stringify(table)};`);
writeFileSync(`${out}index.html`, `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src ${server || "'self'"}">
<title>${APP_NAME}</title><link rel="stylesheet" href="app.css"></head><body><div id="root"></div><script src="prices.js"></script><script src="app.js"></script></body></html>`);
console.log("앱 화면을 묶었어요.");

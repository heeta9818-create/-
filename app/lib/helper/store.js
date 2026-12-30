// 저장소. 배포에서는 Upstash Redis(REST), 내 컴퓨터에서 개발할 때는 파일 하나를 쓴다.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const env = () => ({
  url: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
});
const isDev = () => process.env.NODE_ENV !== "production";
export const storeReady = () => Boolean((env().url && env().token) || isDev());

export const storeHalf = () => Boolean(env().url) !== Boolean(env().token);

async function redis(...command) {
  const { url, token } = env();
  const res = await fetch(url, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(5000),
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
  });
  const body = await res.json();
  if (!res.ok || body.error) throw new Error(`저장소 오류 ${res.status}`);
  return body.result;
}

const FILE = () => path.join(process.cwd(), ".helper-data.json");
const load = () => { try { return JSON.parse(readFileSync(FILE(), "utf8")); } catch (e) { if (e.code === "ENOENT") return {}; throw e; } };
const keep = (d) => writeFileSync(FILE(), JSON.stringify(d));

function local(cmd, key, a) {
  const d = load();
  if (d[key]?.until && d[key].until < Date.now()) delete d[key];
  if (cmd === "GET") return d[key]?.v ?? null;
  if (cmd === "DEL") { delete d[key]; keep(d); return null; }
  if (cmd === "SET") d[key] = { v: a };
  if (cmd === "ADD") d[key] = { ...d[key], v: (Number(d[key]?.v) || 0) + a };
  if (cmd === "EXPIRE") d[key] = { ...d[key], until: Date.now() + a * 1000 };
  keep(d);
  return d[key].v;
}

const remote = () => {
  const { url, token } = env();
  if (url && token) return true;
  if (isDev()) return false;
  throw new Error("저장소가 연결되지 않음");
};
export const get = async (key) => (remote() ? redis("GET", key) : local("GET", key));
export const put = async (key, value) => (remote() ? redis("SET", key, value) : local("SET", key, value));
export const del = async (key) => (remote() ? redis("DEL", key) : local("DEL", key));
export async function cache(key, value, ttl) {
  if (remote()) return redis("SET", key, value, "EX", ttl);
  local("SET", key, value); local("EXPIRE", key, ttl);
}
export async function add(key, by, ttl) {
  if (!remote()) { const n = local("ADD", key, by); local("EXPIRE", key, ttl); return n; }
  const n = await redis("INCRBY", key, by);
  // 새로 생긴 열쇠가 아니어도 다시 걸어 둔다. 한 번 실패해도 영영 막히지 않게.
  await redis("EXPIRE", key, ttl);
  return Number(n);
}

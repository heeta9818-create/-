import { createHash } from "node:crypto";
import * as store from "./store.js";

// 말로 묻기는 싸고 여러 번 고쳐 말하게 되고, 아파트 찾기는 웹 검색이라 비싸다.
export const PER_PERSON = { parse: 10, home: 3, preview: 3 };
export const PER_IP = 30;
// 미리보기는 한 장마다 돈이 더 들어서 횟수를 따로 센다.
const POOL = { preview: { tag: ":preview", ip: 10, day: () => whole("HELPER_PREVIEW_DAILY", 20), month: () => whole("HELPER_PREVIEW_MONTHLY", 200) } };
const poolOf = (kind) => POOL[kind] || { tag: "", ip: PER_IP, day: dailyTotal, month: monthlyTotal };
const TTL = 60 * 60 * 48;

export const koreaDay = (now = Date.now()) => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
const whole = (name, normal) => {
  const v = (process.env[name] || "").trim(), n = Number(v);
  return v && Number.isInteger(n) && n >= 0 ? n : normal;
};
export const dailyTotal = () => whole("DAILY_TOTAL_LIMIT", 100);
// 접속 주소는 그대로 저장하지 않는다.
const mask = (v, day) => createHash("sha256").update(`${day}|${process.env.ADMIN_PASSWORD || ""}|${v}`).digest("hex").slice(0, 24);

export function ipOf(req) {
  return req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "none";
}

// 사람, 접속 주소, 전체 순서로 센다. 앞에서 막힌 요청은 전체 횟수를 쓰지 않는다.
export async function take({ kind, visitor, ip, now, s = store }) {
  const day = koreaDay(now), pool = poolOf(kind);
  const person = `helper:p:${day}:${kind}:${mask(visitor, day)}`;
  if (await s.add(person, 1, TTL) > PER_PERSON[kind]) return { ok: false, why: "person" };
  if (await s.add(`helper:i${pool.tag}:${day}:${mask(ip, day)}`, 1, TTL) > pool.ip) return { ok: false, why: "ip" };
  if (await s.add(`helper:t${pool.tag}:${day}`, 1, TTL) > pool.day()) return { ok: false, why: "total" };
  // AI가 고장 난 경우 손님 횟수만 돌려준다. 전체 횟수는 비용 때문에 그대로 둔다.
  return { ok: true, giveBack: () => s.add(person, -1, TTL) };
}

// 한 달 AI 횟수. 다 쓰면 낱말만 보고 계산하는 방식으로 넘어간다.
const MONTH = 60 * 60 * 24 * 40;
export const monthlyTotal = () => whole("HELPER_MONTHLY_CALLS", 1000);
const monthKey = (now) => `helper:m:${koreaDay(now).slice(0, 7)}`;
export async function takeMonth(kind, now, s = store) {
  const pool = poolOf(kind), key = monthKey(now) + pool.tag;
  if (await s.add(key, 1, MONTH) > pool.month()) { await s.add(key, -1, MONTH); return false; }
  if (!pool.tag) await s.add(`${key}:${kind}`, 1, MONTH);
  return true;
}
export async function monthUse(now, s = store) {
  const key = monthKey(now);
  const [all, parse, home, preview] = await Promise.all([key, `${key}:parse`, `${key}:home`, `${key}:preview`].map(async (k) => Number(await s.get(k)) || 0));
  return { all, parse, home, preview, max: monthlyTotal(), previewMax: POOL.preview.month() };
}

// 찾은 아파트는 7일 동안 다시 검색하지 않는다. 저장이 안 되거나 깨졌으면 새로 찾는다.
export async function cachedHome(text, run, s = store) {
  const key = `helper:home:${createHash("sha256").update(text.replace(/\s+/g, "").toLowerCase()).digest("hex")}`;
  try { const hit = JSON.parse(await s.get(key)); if (hit?.name) return hit; } catch {}
  const found = await run();
  if (found) await s.cache(key, JSON.stringify(found), 86400 * 7).catch(() => {});
  return found;
}

// 틀린 것만 센다. 10번 틀리면 마지막으로 틀린 때부터 15분 동안 막는다.
export async function checkLogin(ip, ok, s = store) {
  const key = `helper:login:${mask(ip, "login")}`;
  if (Number(await s.get(key)) >= 10) return "limit";
  if (await s.add(key, 1, 900) > 10) return "limit";
  if (!ok) return "password";
  await s.del(key);
  return "ok";
}

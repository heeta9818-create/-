import { createHash } from "node:crypto";
import * as store from "./store.js";

export const PER_PERSON = 3;
export const PER_IP = 30;
const TTL = 60 * 60 * 48;

export const koreaDay = (now = Date.now()) => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
export const dailyTotal = () => {
  const n = Number(process.env.DAILY_TOTAL_LIMIT);
  return process.env.DAILY_TOTAL_LIMIT && Number.isInteger(n) && n >= 0 ? n : 100;
};
// 접속 주소는 그대로 저장하지 않는다.
const mask = (v, day) => createHash("sha256").update(`${day}|${process.env.ADMIN_PASSWORD || ""}|${v}`).digest("hex").slice(0, 24);

export function ipOf(req) {
  return req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "none";
}

// 사람, 접속 주소, 전체 순서로 센다. 앞에서 막힌 요청은 전체 횟수를 쓰지 않는다.
export async function take({ kind, visitor, ip, now, s = store }) {
  const day = koreaDay(now);
  const person = `helper:p:${day}:${kind}:${mask(visitor, day)}`;
  if (await s.add(person, 1, TTL) > PER_PERSON) return { ok: false, why: "person" };
  if (await s.add(`helper:i:${day}:${mask(ip, day)}`, 1, TTL) > PER_IP) return { ok: false, why: "ip" };
  if (await s.add(`helper:t:${day}`, 1, TTL) > dailyTotal()) return { ok: false, why: "total" };
  // AI가 고장 난 경우 손님 횟수만 돌려준다. 전체 횟수는 비용 때문에 그대로 둔다.
  return { ok: true, giveBack: () => s.add(person, -1, TTL) };
}

export async function checkLogin(ip, ok, s = store) {
  const key = "helper:login:" + mask(ip, "login");
  if (await s.add(key+":all",1,60)>60) return "limit";
  if (Number(await s.get(key)) >= 10) return "limit";
  if (ok) { await s.del(key); return "ok"; }
  await s.add(key,1,900);
  return "password";
}

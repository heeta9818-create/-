import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE = "helper_admin";
export const HOURS = 12;
const secret = () => process.env.ADMIN_PASSWORD || "";
// 로그인 표시에 서명하는 값. 비밀번호와 따로 두어야 표시가 새어 나가도 비밀번호를 맞혀볼 수 없다.
const signKey = () => process.env.HELPER_SESSION_SECRET || (process.env.NODE_ENV === "production" ? "" : "only-for-development-on-my-computer");
export const adminReady = () => secret().length >= 10 && signKey().length >= 32 && signKey() !== secret();

const same = (a, b) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
const sign = (exp) => createHmac("sha256", signKey()).update(`helper-admin|${secret()}|${exp}`).digest("hex");

export const passwordOk = (v) => adminReady() && typeof v === "string" && v.length <= 200 && same(v, secret());
export const issue = (now = Date.now()) => { const exp = now + HOURS * 3600e3; return `${exp}.${sign(exp)}`; };
export function tokenOk(token, now = Date.now()) {
  if (!adminReady() || typeof token !== "string") return false;
  const [exp, mac] = token.split(".");
  return /^\d+$/.test(exp) && Number(exp) > now && Boolean(mac) && same(mac, sign(exp));
}

// 다른 사이트에서 보낸 요청은 받지 않는다.
export function sameSite(req) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try { return new URL(origin).host === (req.headers.get("x-forwarded-host") || req.headers.get("host")); } catch { return false; }
}

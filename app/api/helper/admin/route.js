import { COOKIE, HOURS, adminReady, issue, passwordOk, sameSite, tokenOk } from "../../../lib/helper/auth.js";
import { checkTable } from "../../../lib/helper/calc.js";
import { ipOf, koreaDay, checkLogin } from "../../../lib/helper/limit.js";
import { loadPrices, savePrices } from "../../../lib/helper/prices.js";
import { json, readBody } from "../../../lib/helper/guard.js";
import { storeReady } from "../../../lib/helper/store.js";

export const dynamic = "force-dynamic";
const isOwner = (req) => tokenOk(req.cookies.get(COOKIE)?.value);
const cookie = (maxAge) => ({ httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/api/helper/admin", maxAge });

export async function GET(req) {
  if (!isOwner(req)) return json({ error: "login", ready: adminReady() && storeReady() }, 401);
  try { return json({ prices: await loadPrices() }); } catch { return json({error:"off"},503); }
}

// 로그인
export async function POST(req) {
  if (!sameSite(req)) return json({ error: "blocked" }, 403);
  if (!adminReady() || !storeReady()) return json({ error: "off" }, 503);
  const body = await readBody(req, 1000);
  let res;
  try {
    const result = await checkLogin(ipOf(req),passwordOk(body?.password));
    if (result !== "ok") return json({error:result},result==="limit"?429:401);
    res = json({prices:await loadPrices()});
  } catch { return json({error:"off"},503); }
  res.cookies.set(COOKIE, issue(), cookie(HOURS * 3600));
  return res;
}

// 가격표 저장
export async function PUT(req) {
  if (!sameSite(req)) return json({ error: "blocked" }, 403);
  if (!isOwner(req)) return json({ error: "login" }, 401);
  const { table, errors } = checkTable(await readBody(req, 20000));
  if (!table) return json({ error: "table", errors }, 400);
  table.updated = koreaDay();
  try { await savePrices(table); } catch { return json({ error: "off" }, 503); }
  return json({ prices: table });
}

// 로그아웃
export async function DELETE(req) {
  if (!sameSite(req)) return json({ error: "blocked" }, 403);
  const res = json({ ok: true });
  res.cookies.set(COOKIE, "", cookie(0));
  return res;
}

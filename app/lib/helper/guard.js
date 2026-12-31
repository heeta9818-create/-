// AI를 쓰는 두 주소(parse, home)가 함께 쓰는 순서: 확인 → 개인정보 지우기 → 횟수 → AI
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { aiReady } from "./ai.js";
import { sameSite } from "./auth.js";
import { APP_ORIGIN } from "./host.js";
import { cachedHome, ipOf, take, takeMonth } from "./limit.js";
import { cleanPreview, pictureReady, repaint } from "./picture.js";
import { storeReady } from "./store.js";
import { stripPersonal } from "./text.js";

export const json = (body, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function readBody(req, max) {
  const text = await req.text();
  if (text.length > max) return null;
  try { const b = JSON.parse(text); return b && typeof b === "object" ? b : null; } catch { return null; }
}

const allowed = (req) => sameSite(req) || req.headers.get("origin") === APP_ORIGIN;

// 손님마다 표를 하나 줘서 하루 횟수를 센다.
function visit(req) {
  const known = req.cookies.get("helper_visitor")?.value;
  const visitor = /^[0-9a-f-]{36}$/.test(known || "") ? known : randomUUID();
  const reply = (b, status) => {
    const res = json(b, status);
    if (visitor !== known) res.cookies.set("helper_visitor", visitor, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 86400 * 30, path: "/" });
    return res;
  };
  return { visitor, reply };
}

export async function previewRoute(req) {
  if (!allowed(req)) return json({ error: "blocked" }, 403);
  if (!pictureReady() || !storeReady()) return json({ error: "off" }, 503);
  if (Number(req.headers.get("content-length")) > 3_000_000) return json({ error: "photo" }, 413);
  const want = cleanPreview(await readBody(req, 3_000_000));
  if (!want) return json({ error: "photo" }, 400);
  const { visitor, reply } = visit(req);
  let turn;
  try {
    turn = await take({ kind: "preview", visitor, ip: ipOf(req) });
    if (!turn.ok) return reply({ error: "limit", why: turn.why }, 429);
    if (!(await takeMonth("preview"))) { await turn.giveBack(); return reply({ error: "limit", why: "month" }, 429); }
  } catch { console.error("[helper] 횟수 저장소 오류"); return reply({ error: "off" }, 503); }
  try { return reply({ picture: await repaint(want) }); } catch (e) {
    // 사진과 AI의 답은 기록에 남기지 않는다.
    console.error("[helper] preview 실패", e?.name, e?.status || "");
    await turn.giveBack().catch(() => {});
    return reply({ error: e?.status === 400 ? "photo" : "failed" }, 502);
  }
}

export async function aiRoute(req, kind, maxText, run) {
  if (!allowed(req)) return json({ error: "blocked" }, 403);
  if (!aiReady() || !storeReady()) return json({ error: "off" }, 503);
  const body = await readBody(req, 4000);
  const text = stripPersonal(typeof body?.text === "string" ? body.text.slice(0, maxText) : "");
  if (!text) return json({ error: "empty" }, 400);

  const { visitor, reply } = visit(req);
  let turn;
  try { turn = await take({ kind, visitor, ip: ipOf(req) }); } catch { console.error("[helper] 횟수 저장소 오류"); return reply({ error: "off" }, 503); }
  if (!turn.ok) return reply({ error: "limit", why: turn.why }, 429);
  const call = async () => {
    if (!(await takeMonth(kind))) throw new Error("month");
    return run(text, body);
  };
  try {
    return reply({ text, result: await (kind === "home" ? cachedHome(text, call) : call()) });
  } catch (e) {
    if (e?.message === "month") { await turn.giveBack().catch(() => {}); return reply({ error: "limit", why: "month" }, 429); }
    // 손님이 쓴 글은 기록에 남기지 않는다.
    console.error(`[helper] ${kind} 실패`, e?.name, e?.status || "");
    await turn.giveBack().catch(() => {});
    return reply({ error: "failed" }, 502);
  }
}

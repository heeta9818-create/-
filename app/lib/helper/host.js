// 웹과 안드로이드 앱의 다른 점을 여기서만 다룬다.
// 앱에는 가격표(HELPER_PRICES)가 들어 있어서 서버가 없거나 인터넷이 끊겨도 계산한다.
export const APP_ORIGIN = "https://appassets.androidplatform.net";
const SERVER = process.env.NEXT_PUBLIC_HELPER_API || "";
const packed = () => globalThis.HELPER_PRICES || null;
const phone = () => globalThis.AndroidApp || null;

export async function loadInfo() {
  const own = packed() && { prices: packed(), ai: false };
  if (own && !SERVER) return own;
  try {
    const r = await fetch(`${SERVER}/api/helper/info`, { cache: "no-store" });
    if (!r.ok) throw new Error("info");
    return await r.json();
  } catch { return own || { failed: true }; }
}

export async function post(kind, body) {
  const res = await fetch(`${SERVER}/api/helper/${kind}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return res.ok ? data : { error: data.error || "failed", why: data.why };
}

const webEar = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = () => (phone() ? phone().canListen() : Boolean(webEar()));

// 다 들으면 done(글자), 못 들으면 done("", 까닭). 멈추는 함수를 돌려준다.
export function listen(done) {
  if (phone()) {
    window.onHeard = (t) => { window.onHeard = null; done(t); };
    phone().listen();
    return () => {};
  }
  const e = new (webEar())();
  let over = false;
  const end = (t, why) => { if (!over) { over = true; done(t, why); } };
  e.lang = "ko-KR"; e.interimResults = false;
  e.onresult = (ev) => end(ev.results[0][0].transcript);
  e.onerror = (ev) => end("", ev.error);
  e.onend = () => end("", "aborted");
  try { e.start(); } catch { end("", "aborted"); }
  return () => e.stop();
}

export const copy = async (t) => {
  if (phone()) return phone().copy(t);
  if (!navigator.clipboard) throw new Error("clipboard");
  return navigator.clipboard.writeText(t);
};

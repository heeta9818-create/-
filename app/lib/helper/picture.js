// 방 사진에서 벽지와 바닥만 바꾼다. 사진은 저장하지 않고 AI 회사에 보낸 뒤 버린다.
import { FLOORS, WALLS, goodSize } from "./looks.js";

export const pictureReady = () => Boolean(process.env.OPENAI_API_KEY);
const MAX = 2_000_000;

export function cleanPreview(b) {
  const wall = Object.hasOwn(WALLS, b?.wall) ? b.wall : "", floor = Object.hasOwn(FLOORS, b?.floor) ? b.floor : "";
  if (b?.agree !== true || (!wall && !floor) || !goodSize(b.w, b.h)) return null;
  const head = "data:image/jpeg;base64,";
  if (typeof b.photo !== "string" || !b.photo.startsWith(head)) return null;
  const photo = Buffer.from(b.photo.slice(head.length), "base64");
  if (photo.length < 100 || photo.length > MAX || photo[0] !== 0xff || photo[1] !== 0xd8 || photo[2] !== 0xff) return null;
  return { wall, floor, photo, w: b.w, h: b.h };
}

export const previewPrompt = ({ wall, floor }) => [
  "Edit this phone photo of a room in a Korean apartment.",
  wall ? `Replace the covering on the walls with ${WALLS[wall][2]}.` : "Do not change the walls.",
  floor ? `Replace the floor covering with ${FLOORS[floor][2]}.` : "Do not change the floor.",
  "Keep everything else exactly as it is: camera angle, room shape, ceiling, moldings, doors, windows, furniture, belongings, people, clutter, light and shadows.",
  "It must still look like the same ordinary phone photo. Do not tidy, stage or decorate the room. Do not add text.",
].join(" ");

export async function repaint(p) {
  const f = new FormData();
  f.set("model", process.env.HELPER_IMAGE_MODEL || "gpt-image-2.6-flare");
  f.set("image", new Blob([p.photo], { type: "image/jpeg" }), "room.jpg");
  f.set("prompt", previewPrompt(p));
  f.set("size", `${p.w}x${p.h}`);
  f.set("quality", "medium");
  f.set("output_format", "jpeg");
  f.set("output_compression", "85");
  const res = await fetch(`${process.env.OPENAI_BASE_URL || "https://api.openai.com/v1"}/images/edits`, {
    method: "POST", headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: f, signal: AbortSignal.timeout(110_000),
  });
  const body = await res.json().catch(() => ({}));
  const b64 = body?.data?.[0]?.b64_json;
  if (!res.ok || !b64) throw Object.assign(new Error("picture"), { status: res.status, code: String(body?.error?.code || "") });
  return `data:image/jpeg;base64,${b64}`;
}

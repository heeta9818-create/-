import { aiReady } from "../../../lib/helper/ai.js";
import { loadPrices } from "../../../lib/helper/prices.js";
import { pictureReady } from "../../../lib/helper/picture.js";
import { json } from "../../../lib/helper/guard.js";
import { storeReady } from "../../../lib/helper/store.js";

export const dynamic = "force-dynamic";
export async function GET() {
  // 저장소가 고장 났을 때 예전 가격을 보여주지 않는다.
  try { return json({ prices: await loadPrices(), ai: aiReady() && storeReady(), preview: pictureReady() && storeReady() }); } catch { return json({ error: "prices" }, 503); }
}

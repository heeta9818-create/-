import { aiReady } from "../../../lib/helper/ai.js";
import { loadPrices } from "../../../lib/helper/prices.js";
import { json } from "../../../lib/helper/guard.js";
import { storeReady } from "../../../lib/helper/store.js";

export const dynamic = "force-dynamic";
export async function GET() {
  try { return json({ prices: await loadPrices(), ai: aiReady() && storeReady() }); }
  catch { return json({error:"prices"},503); }
}

import * as store from "./store.js";
import { checkTable } from "./calc.js";

const KEY = "helper:prices";
const EMPTY = { updated: "", items: {} };

const read = (text) => { try { return checkTable(JSON.parse(text)).table || null; } catch { return null; } };

// 관리자가 저장한 표가 먼저, 없으면 PRICE_TABLE_JSON, 그것도 없으면 빈 표.
export async function loadPrices(s = store) {
  let saved = null;
  if (s.storeReady()) {
    try { saved = await s.get(KEY); } catch { console.error("[helper] 가격표를 읽지 못함"); }
  }
  return (saved && read(saved)) || read(process.env.PRICE_TABLE_JSON || "") || EMPTY;
}
export const savePrices = (table, s = store) => s.put(KEY, JSON.stringify(table));

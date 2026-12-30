import * as store from "./store.js";
import { checkTable } from "./calc.js";

const KEY = "helper:prices";
const EMPTY = { updated: "", items: {} };

const read = (text) => { try { return checkTable(JSON.parse(text)).table || null; } catch { return null; } };

// 관리자가 저장한 표가 먼저, 없으면 PRICE_TABLE_JSON, 그것도 없으면 빈 표.
export async function loadPrices(s = store) {
  if (s.storeReady()) {
    const saved = await s.get(KEY);
    if (saved != null) {
      const table = read(saved);
      if (!table) throw new Error("가격표 형식 오류");
      return table;
    }
  } else if (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN) {
    throw new Error("저장소 설정 오류");
  }
  return read(process.env.PRICE_TABLE_JSON || "") || EMPTY;
}
export async function savePrices(table, s = store) {
  await loadPrices(s);
  await s.put(KEY, JSON.stringify(table));
}

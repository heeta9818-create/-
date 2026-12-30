import * as store from "./store.js";
import { checkTable } from "./calc.js";

const KEY = "helper:prices";
const EMPTY = { updated: "", items: {} };

const read = (text) => { try { return checkTable(JSON.parse(text)).table || null; } catch { return null; } };

// 저장소가 고장 났거나 저장된 표가 깨졌으면 예전 값으로 넘어가지 않고 오류를 낸다.
// 관리자가 저장한 표가 먼저, 없으면 PRICE_TABLE_JSON, 그것도 없으면 빈 표.
export async function loadPrices(s = store) {
  if (s.storeReady()) {
    const saved = await s.get(KEY);
    if (saved != null) {
      const table = read(saved);
      if (!table) throw new Error("damaged");
      return table;
    }
  } else if (s.storeHalf?.()) throw new Error("저장소 설정이 반만 되어 있음");
  return read(process.env.PRICE_TABLE_JSON || "") || EMPTY;
}
export const savePrices = (table, s = store) => s.put(KEY, JSON.stringify(table));

// 관리자 화면용. 표가 깨졌으면 빈 표를 주어 새로 저장할 수 있게 한다.
export async function loadForOwner(s = store) {
  try { return { prices: await loadPrices(s) }; } catch (e) {
    if (e.message !== "damaged") throw e;
    return { prices: EMPTY, damaged: true };
  }
}

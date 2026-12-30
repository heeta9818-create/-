import { ITEMS, groupOf } from "./catalog.js";
import { choose, toSize } from "./calc.js";

// 전각 숫자(０１０)도 보통 숫자로 바꾼 뒤 본다.
export const tidy = (t) => String(t).normalize("NFKC").replace(/(\d)\s*m2/g, "$1㎡").replace(/\s+/g, " ").trim();

// 동·호수
const stripUnit = (t) => t
  .replace(/\d{1,4}\s*동\s*[,./-]\s*\d{3,4}(?!\d|\s*[평㎡])\s*호?/g, " ")
  .replace(/\d+\s*동\s*\d{3,4}(?![\d\s]*[평㎡])\s*호?/g, " ")
  .replace(/\d{3,4}\s*동(?=\s|$|에|이|의|입)/g, " ")
  .replace(/\d+\s*호/g, " ")
  .replace(/(^|[^\d.])\d{3,4}\s*[\s/]\s*\d{3,4}(?!\d|\s*[평㎡만천원년])/g, "$1 ");

// AI로 보내기 전에 동·호수, 전화번호, 메일, 주민번호나 계좌처럼 생긴 숫자를 지운다.
export const stripPersonal = (t) => stripUnit(tidy(t)
  .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, " ")
  .replace(/\d{6}\s*-?\s*[1-8]\d{6}(?!\d)/g, " ")
  .replace(/(?:\+?82[\s-]*)?0?1[016789][\s.-]*\d{3,4}[\s.-]*\d{4}/g, " ")
  .replace(/0\d{1,2}[\s.()-]*\d{3,4}[\s.()-]*\d{4}/g, " ")
  .replace(/\d{2,6}(-\d{2,8}){2,}/g, " ")
  .replace(/\d{10,}/g, " ")
  .replace(/(^|\D)\d{3,4}\s*-\s*\d{3,4}(?!\d)/g, "$1 "))
  .replace(/\s+/g, " ").trim();

// "싹 다 고치면"처럼 말할 때 넣는 기본 공사. 화면에 그대로 보여주고 손님이 뺄 수 있다.
export const WHOLE = [["silk", 1], ["jang", 1], ["over", 1], ["sink", 1], ["film", 5], ["light", 1]];
const isWhole = (t) => /올\s*수리|올\s*리모델링|싹|전부|(집|전체)\s*(전체|다|를)?\s*(수리|리모델링|인테리어)|다\s*고치/.test(t);

// 목록에 없지만 자주 묻는 공사. "안방수리"는 방수가 아니다.
const OTHER = /보일러|누수|(?<!안)방수|에어컨|단열|탄성코트|페인트|붙박이장|베란다\s*확장|줄눈|곰팡이/g;
const NUM = { 한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7 };
// "욕실 덧방 두 곳", "방문 필름 5개"에서 개수를 읽는다. 중문과 창문은 방문이 아니라서 먼저 지운다.
function quantity(t, unit) {
  const noun = unit === "개" ? "(?:방문|문짝|문틀|문)" : "(?:욕실|화장실)";
  const m = t.replace(/중문|창문|이랑|랑|하고|그리고/g, "/").match(new RegExp(`${noun}[^\\d,/문]{0,8}?(\\d{1,2}|하나|둘|셋|다섯|여섯|일곱|한|두|세|네)\\s*(?:개|곳|군데|짝)`));
  return m ? NUM[m[1]] || Number(m[1]) : 0;
}

// AI 없이 낱말만 보고 짐작한다.
export function readWords(t) {
  const self = /셀프|벽지\s*만|벽지\s*값|직접\s*(도배|바르|할)/.test(t) ? "self" : "";
  const table = [
    [/합지/, `hapji${self}`], [/도배|벽지|실크/, `silk${self}`], [/마루/, "maru"], [/장판|바닥/, "jang"],
    [/욕실|화장실/, /철거|뜯/.test(t) ? "full" : "over"], [/싱크|주방|부엌/, "sink"],
    [/샷시|샤시|창호|창문/, "window"], [/중문/, "mid"], [/집\s*전체\s*철거/, "demo"], [/필름/, "film"], [/문틀/, "set"],
    [/방문|문짝/, "leaf"], [/전기|콘센트/, "elec"], [/조명|전등/, "light"], [/몰딩/, "mold"], [/목공|가벽|천장\s*(공사|철거|교체|보수)/, "ceil"],
  ];
  const items = [];
  for (const [re, id] of table) {
    if (re.test(t) && !items.some((x) => groupOf(x.id) === groupOf(id))) items.push({ id, qty: groupOf(id).first || 1 });
  }
  const whole = !items.length && isWhole(t);
  if (whole) items.push(...WHOLE.map(([id, qty]) => ({ id, qty })));
  for (const x of items) if (groupOf(x.id).unit) x.qty = quantity(t, groupOf(x.id).unit) || x.qty;
  const unknown = [...new Set(t.match(OTHER) || [])];
  const m = t.match(/(\d{2})\s*평/);
  return { items, pyeong: m ? Number(m[1]) : 0, unknown, apt: "", reply: whole ? "보통 많이 하시는 공사로 넣어봤어요. 안 하실 건 빼주세요." : "" };
}

// 이런 말은 낱말만 봐서는 거꾸로 알아듣는다.
export const hasNegation = (t) => /빼|말고|취소|제외|없이|안\s*(할|해|하)|하지\s*(마|않)|그만|아니/.test(t);

export const cleanUnknown = (list) => [...new Set((Array.isArray(list) ? list : [])
  .filter((x) => typeof x === "string" && x.trim() && !/\d/.test(x)).map((x) => x.trim().slice(0, 20)))].slice(0, 6);

// AI 답은 믿지 않고 아는 항목과 말이 되는 값만 남긴다. 금액이 섞인 말은 버린다.
export function cleanParsed(r) {
  if (!r || typeof r !== "object" || !Array.isArray(r.items)) return null;
  const items = r.items.slice(0, 20)
    .filter((x) => x && Object.hasOwn(ITEMS, x.id))
    .map((x) => ({ id: x.id, qty: Math.min(10, Math.max(1, Math.round(Number(x.qty)) || 1)) }));
  const pyeong = Number(r.pyeong) >= 5 && Number(r.pyeong) <= 200 ? Math.round(Number(r.pyeong)) : 0;
  const unknown = cleanUnknown(r.unknown);
  const reply = typeof r.reply === "string" && !/[\d일이삼사오육칠팔구십백천]\s*(만|천|억|원)/.test(r.reply) ? r.reply.trim().slice(0, 160) : "";
  const apt = typeof r.apt === "string" ? stripPersonal(r.apt).slice(0, 40) : "";
  return { items, pyeong, unknown, apt, reply };
}

// keep: 지금 고른 것에 더하기, 아니면 새로 만들기
export function applyParsed(state, r, keep) {
  let pick = keep ? { ...state.pick } : {};
  for (const x of r.items) pick = choose(pick, x.id, x.qty);
  let size = state.size;
  const say = [];
  if (r.pyeong) {
    size = toSize(r.pyeong);
    if (!size) say.push(`${r.pyeong}평은 아직 가격을 못 채웠어요.`);
  }
  if (r.unknown.length) say.push(`${r.unknown.join(", ")}: 이 목록에는 없는 공사예요. 카톡으로 물어봐 주세요.`);
  if (r.reply) say.push(r.reply);
  const unknown = cleanUnknown([...(keep ? state.unknown || [] : []), ...r.unknown]);
  return { pick, size, unknown, home: r.pyeong ? null : state.home, say: say.join(" ") };
}

const normUrl = (u) => { try { const x = new URL(u); return x.protocol === "https:" ? x.origin + x.pathname.replace(/\/$/, "") + x.search : ""; } catch { return ""; } };

// 실제 검색 결과에 있던 주소만 출처로 인정한다. 출처가 하나도 없으면 못 찾은 것으로 본다.
export function cleanHome(r, seenUrls) {
  if (!r || r.found !== true || typeof r.name !== "string" || !r.name.trim()) return null;
  const areas = [...new Set((Array.isArray(r.areas) ? r.areas : []).map(Number).filter((n) => n >= 15 && n <= 300).map(Math.floor))]
    .sort((a, b) => a - b).slice(0, 12);
  const seen = new Set(seenUrls.map(normUrl).filter(Boolean));
  const sources = [...new Set((Array.isArray(r.sources) ? r.sources : []).filter((u) => typeof u === "string" && seen.has(normUrl(u))))].slice(0, 3);
  const y = Number(r.year);
  return areas.length && sources.length
    ? { name: r.name.trim().slice(0, 40), year: y >= 1955 && y <= 2035 ? y : 0, areas, sources }
    : null;
}

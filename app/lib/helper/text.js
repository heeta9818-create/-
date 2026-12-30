import { ITEMS, groupOf } from "./catalog.js";
import { choose, toSize } from "./calc.js";

// 동·호수
const stripUnit = (t) => t
  .replace(/\d+\s*동\s*\d{3,4}(?![\d\s]*[평㎡])\s*호?/g, " ")
  .replace(/\d{3,4}\s*동(?=\s|$|에|이|의|입)/g, " ")
  .replace(/\d+\s*호/g, " ");

// AI로 보내기 전에 동·호수, 전화번호, 메일, 주민번호나 계좌처럼 생긴 숫자를 지운다.
export const stripPersonal = (t) => stripUnit(String(t).normalize("NFKC").replace(/(\d)\s*m2/g, "$1㎡")
  .replace(/\d{1,4}\s*동\s*[,./-]?\s*\d{3,4}(?!\d|\s*평)\s*호?/g, " ")
  .replace(/\d{1,4}\s*동(?=[,./-])/g, " ")
  .replace(/0\d{1,2}\s*\(\s*\d{3,4}\s*\)\s*\d{4}/g, " ")
  .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, " ")
  .replace(/\d{6}\s*-?\s*[1-8]\d{6}(?!\d)/g, " ")
  .replace(/(?:\+?82[\s-]*)?0?1[016789][\s.-]*\d{3,4}[\s.-]*\d{4}/g, " ")
  .replace(/0\d{1,2}[\s.-]*\d{3,4}[\s.-]*\d{4}/g, " ")
  .replace(/\d{2,6}(-\d{2,8}){2,}/g, " ")
  .replace(/\d{10,}/g, " ")
  .replace(/(^|\D)\d{3,4}\s*-\s*\d{3,4}(?!\d)/g, "$1 "))
  .replace(/\s+/g, " ").trim();

export const unsafeText = t => /@|\d{4}|\d\s*동|\d\s*호|(?:\d[\s().,/-]*){7}/.test(t);
export const safeHome = t => !unsafeText(t) && /^[가-힣a-zA-Z0-9 .·()-]+$/.test(t) && /[가-힣a-zA-Z]/.test(t);
export function quantity(t, id) {
  const noun = ["leaf","film","set"].includes(id) ? "(?:방문|문짝|문틀|문)" : "(?:욕실|화장실)";
  const n = t.match(new RegExp(noun + "\\s*(?:은|는|을|를)?\\s*(10|[1-9한두세네]|다섯)\\s*(?:개|곳|군데|짝)"))?.[1];
  return ({한:1,두:2,세:3,네:4,다섯:5})[n] || Number(n) || 0;
}

// AI 없이 낱말만 보고 짐작한다. 결과는 손님이 맞다고 눌러야 적용된다.
export function readWords(t) {
  const table = [
    [/합지/, "hapji"], [/도배|벽지|실크/, "silk"], [/마루/, "maru"], [/장판|바닥/, "jang"],
    [/욕실|화장실/, /철거|뜯/.test(t) ? "full" : "over"], [/싱크|주방|부엌/, "sink"],
    [/샷시|샤시|창호|창문/, "window"], [/중문/, "mid"], [/필름/, "film"], [/문틀/, "set"],
    [/방문|문짝/, "leaf"], [/전기|콘센트/, "elec"], [/조명|전등/, "light"], [/몰딩/, "mold"], [/목공|가벽|천장\s*(?:공사|철거|보수)/, "ceil"],
  ];
  const items = [];
  for (const [re, id] of table) {
    if (re.test(t) && !items.some((x) => groupOf(x.id) === groupOf(id))) items.push({ id, qty: groupOf(id).first || 1 });
  }
  for (const x of items) if (groupOf(x.id).unit) x.qty = quantity(t,x.id) || x.qty;
  const unknown = [...new Set(t.match(/보일러|누수|방수|에어컨|단열|탄성코트|도장|페인트|붙박이장|베란다 확장|줄눈|곰팡이/g) || [])];
  // 알려진 공사 외의 구절은 원문을 저장하지 않고 상담 대상으로 남긴다.
  const extra = t.split(/[,，+·]|그리고|하고|이랑|랑|\s및\s/).map(x=>x.trim())
    .some(x=> /[가-힣]{2}/.test(x) && !table.some(([re])=>re.test(x)) &&
      !unknown.some(v=>x.includes(v)) && !/^(?:\d+평(?:형|대)?|교체|시공|추가|해주세요|해줘요)$/.test(x));
  if(extra)unknown.push("입력 중 확인이 필요한 기타 공사");
  const m = t.match(/(\d{2})\s*평/);
  return { items, pyeong: m ? Number(m[1]) : 0, unknown, reply: "" };
}

// 이런 말은 낱말만 봐서는 거꾸로 알아듣는다.
export const hasNegation = (t) => /빼|말고|취소|제외|없이|안\s*(할|해|하)|하지\s*(마|않)|그만|아니/.test(t);

// AI 답은 믿지 않고 아는 항목과 말이 되는 값만 남긴다. 금액이 섞인 말은 버린다.
export function cleanParsed(r) {
  if (!r || typeof r !== "object" || !Array.isArray(r.items)) return null;
  const items = r.items.slice(0, 20)
    .filter((x) => x && Object.hasOwn(ITEMS, x.id))
    .map((x) => ({ id: x.id, qty: Math.min(10, Math.max(1, Math.round(Number(x.qty)) || 1)) }));
  const pyeong = Number(r.pyeong) >= 5 && Number(r.pyeong) <= 200 ? Math.round(Number(r.pyeong)) : 0;
  const unknown = (Array.isArray(r.unknown) ? r.unknown : [])
    .filter((x) => typeof x === "string" && x.trim() && !/\d/.test(x)).slice(0, 4).map((x) => x.trim().slice(0, 20));
  const reply = typeof r.reply === "string" && !/[\d일이삼사오육칠팔구십백천]\s*(만|천|억|원)/.test(r.reply) ? r.reply.trim().slice(0, 160) : "";
  return { items, pyeong, unknown, reply };
}

// keep: 지금 고른 것에 더하기, 아니면 새로 만들기
export function applyParsed(state, r, keep) {
  let pick = keep ? { ...state.pick } : {};
  for (const x of r.items) pick = choose(pick, x.id, x.qty);
  let size = state.size;
  const say = [];
  if (r.pyeong) {
    size = toSize(r.pyeong);
    if (!size) say.push(`${r.pyeong}평은 별도 상담이 필요합니다.`);
  }
  if (r.unknown.length) say.push(`${r.unknown.join(", ")}: 이 목록에는 없는 공사예요. 카톡으로 물어봐 주세요.`);
  if (r.reply) say.push(r.reply);
  if (size === null) say.push("집 크기도 골라주세요.");
  return { pick, size, unknown: [...new Set([...(keep ? state.unknown || [] : []), ...r.unknown])], home: r.pyeong ? null : state.home, say: say.join(" ") || "선택한 공사와 수량을 확인해 주세요." };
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

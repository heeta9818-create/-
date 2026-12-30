import { GROUPS, ITEMS, groupOf, label, sizeName } from "./catalog.js";

// 만 원 단위 [최소, 최대]. 잘못 넣은 값이 손님 화면에 나가지 않게 막는다.
export const validRange = (r) =>
  Array.isArray(r) && r.length === 2 &&
  r.every((n) => typeof n === "number" && Number.isFinite(n) && n > 0 && n <= 100000) && r[0] <= r[1];

// 관리자 화면이나 환경변수에서 온 가격표를 검사한다. 하나라도 틀리면 어디인지 알려준다.
export function checkTable(raw) {
  if (!raw || typeof raw !== "object" || !raw.items || typeof raw.items !== "object" || Array.isArray(raw.items)) {
    return { errors: ["가격표 모양이 맞지 않아요."] };
  }
  const items = {}, errors = [];
  for (const [id, row] of Object.entries(raw.items)) {
    if (!Object.hasOwn(ITEMS, id) || !row || typeof row !== "object") { errors.push(`모르는 항목: ${id.slice(0, 20)}`); continue; }
    const out = {};
    for (const s of [24, 30]) {
      if (row[s] == null) continue;
      if (validRange(row[s])) out[s] = [...row[s]];
      else errors.push(`${ITEMS[id]} ${sizeName(s)}`);
    }
    if (row.low === true) out.low = true;
    if (row.web === true) out.web = true;
    if (out[24] || out[30]) items[id] = out;
  }
  const updated = /^\d{4}-\d{2}-\d{2}$/.test(raw.updated) ? raw.updated : "";
  return errors.length ? { errors } : { table: { updated, items }, errors };
}

// 크기를 모르는 집(0)은 개수로 세는 공사이고 두 크기 값이 같을 때만 계산한다.
export function price(items, id, size) {
  const row = items[id];
  if (!row) return null;
  if (size === 24 || size === 30) return row[size] || null;
  const a = row[24], b = row[30];
  return groupOf(id).unit && a && b && a[0] === b[0] && a[1] === b[1] ? a : null;
}

// size가 null이면 아직 고르지 않은 상태라 금액을 내지 않는다.
// unknown은 목록에 없어 금액에 넣지 못한 공사 이름이다.
export function calc(items, size, pick, unknown = []) {
  let lo = 0, hi = 0;
  const rows = [], missing = [];
  for (const g of GROUPS) for (const id of Object.keys(g.options)) {
    const qty = pick[id];
    if (!qty) continue;
    const row = { id, name: label(id, qty) };
    const p = size === null ? null : price(items, id, size);
    if (p) {
      row.lo = p[0] * qty; row.hi = p[1] * qty;
      if (items[id].low) row.low = true;
      if (items[id].web) row.web = true;
      lo += row.lo; hi += row.hi;
    } else if (size !== null) missing.push(ITEMS[id]);
    rows.push(row);
  }
  missing.push(...unknown);
  return { rows, lo, hi, missing, wait: size === null };
}

export function choose(pick, id, qty) {
  const g = groupOf(id), next = { ...pick };
  for (const i of Object.keys(g.options)) delete next[i];
  if (qty) next[id] = g.unit ? Math.min(10, Math.max(1, Math.round(qty) || 1)) : 1;
  return next;
}

export function toggle(pick, id) {
  const g = groupOf(id);
  const had = Object.keys(g.options).map((i) => pick[i]).find(Boolean);
  return choose(pick, id, pick[id] ? 0 : had || g.first || 1);
}

export function cleanPick(raw) {
  let pick = {};
  if (raw && typeof raw === "object") for (const [id, q] of Object.entries(raw)) {
    if (Object.hasOwn(ITEMS, id) && Number(q) > 0) pick = choose(pick, id, Number(q));
  }
  return pick;
}

// 집 전체 철거비에 욕실·샷시 철거가 들었는지 확인되지 않아서 겹칠 수 있다고 알린다.
export function overlap(pick) {
  const w = [pick.full && "욕실", pick.window && "샷시"].filter(Boolean);
  return pick.demo && w.length ? `${w.join("·")} 철거비가 집 전체 철거와 겹쳤을 수 있어요. 물어보실 때 확인해 주세요.` : "";
}

export const toSize = (n) => (n >= 22 && n <= 26 ? 24 : n >= 30 && n <= 39 ? 30 : 0);
export const areaSize = (a) => (a >= 55 && a < 65 ? 24 : a >= 80 && a < 90 ? 30 : 0);

export const man = (n) => Math.round(n).toLocaleString("ko-KR");
export const range = (a, b) => (man(a) === man(b) ? `약 ${man(a)}만 원` : `${man(a)}만 ~ ${man(b)}만 원`);

export function summary(items, size, pick, unknown = []) {
  const c = calc(items, size, pick, unknown);
  const lines = [`우리 집 수리 문의 (${size === null ? "크기 아직 모름" : sizeName(size)})`];
  for (const r of c.rows) lines.push(`- ${r.name}${r.hi ? `: ${range(r.lo, r.hi)}` : ""}`);
  if (c.wait && c.rows.length) for (const n of [24, 30]) {
    const x = calc(items, n, pick, unknown);
    if (x.hi) lines.push(`${n === 24 ? "24평이면" : "30평대면"} ${range(x.lo, x.hi)}${x.missing.length ? ` (빠진 공사: ${x.missing.join(", ")})` : ""}`);
  }
  if (c.hi) lines.push(`${c.missing.length ? "일부만 더한 금액" : "합계"}: ${range(c.lo, c.hi)}`);
  if (c.missing.length) lines.push(`금액에 없는 공사: ${c.missing.join(", ")}`);
  if (overlap(pick)) lines.push(overlap(pick));
  if (c.hi || c.wait) lines.push("참고용으로 계산한 금액이고 견적은 아닙니다.");
  return lines.join("\n");
}

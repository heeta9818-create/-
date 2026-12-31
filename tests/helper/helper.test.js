import test from "node:test";
import assert from "node:assert/strict";
import { calc, checkTable, choose, cleanPick, overlap, price, summary, toggle } from "../../app/lib/helper/calc.js";
import { applyParsed, cleanHome, cleanParsed, hasNegation, readWords, stripPersonal } from "../../app/lib/helper/text.js";
import { PER_IP, PER_PERSON, cachedHome, checkLogin, koreaDay, monthUse, monthlyTotal, take, takeMonth } from "../../app/lib/helper/limit.js";

// 시험용으로 지어낸 숫자. 실제 가격이 아니다.
const items = { silk: { 24: [10, 20], 30: [30, 40] }, over: { 24: [5, 6], 30: [5, 6] }, elec: { 30: [7, 8] } };

test("크기를 고르기 전에는 금액을 내지 않는다", () => {
  const c = calc(items, null, { silk: 1 });
  assert.equal(c.hi, 0); assert.equal(c.wait, true); assert.deepEqual(c.missing, []);
});
test("개수를 곱하고, 가격이 없는 공사는 빠진 것으로 알린다", () => {
  const c = calc(items, 24, { silk: 1, over: 2, elec: 1 });
  assert.deepEqual([c.lo, c.hi], [20, 32]); assert.deepEqual(c.missing, ["전기 배선·콘센트"]);
  assert.match(summary(items, 24, { silk: 1, elec: 1 }), /일부만 더한 금액[\s\S]*금액에 없는 공사: 전기/);
});
test("다른 크기 집은 개수로 세는 공사만 계산한다", () => {
  assert.equal(price(items, "silk", 0), null); assert.deepEqual(price(items, "over", 0), [5, 6]);
});
test("묶음에서 하나만 고르고 개수는 1~10", () => {
  assert.deepEqual(choose({ silk: 1 }, "hapji", 1), { hapji: 1 });
  assert.deepEqual(choose({}, "over", 99), { over: 10 });
  assert.deepEqual(toggle({ film: 7 }, "set"), { set: 7 }); assert.deepEqual(toggle({ set: 7 }, "set"), {});
  assert.deepEqual(cleanPick({ silk: 1, toString: 1, hack: 3 }), { silk: 1 });
});
test("이상한 가격표는 거절한다", () => {
  for (const r of [[20, 10], [0, 5], ["1", "2"], [1], [-1, 3]]) assert.ok(!checkTable({ items: { silk: { 24: r } } }).table);
  assert.ok(!checkTable({ items: { nope: { 24: [1, 2] } } }).table); assert.ok(!checkTable(null).table);
  assert.deepEqual(checkTable({ updated: "x", items: { silk: { 24: [1, 2], 30: null } } }).table, { updated: "", items: { silk: { 24: [1, 2] } } });
});
test("인터넷 시세 표시와 한 가지 금액", () => {
  const t = checkTable({ items: { hapji: { 24: [7, 7], web: true } } }).table;
  assert.equal(calc(t.items, 24, { hapji: 1 }).rows[0].web, true);
  assert.match(summary(t.items, 24, { hapji: 1 }), /약 7만 원/);
});
test("철거가 겹칠 때 알린다", () => { assert.match(overlap({ demo: 1, full: 1 }), /욕실/); assert.equal(overlap({ demo: 1, over: 1 }), ""); });

test("개인정보를 지우고 필요한 말은 남긴다", () => {
  const t = stripPersonal("도램마을 1403동 1502호 010-1234-5678 a.b@c.com 900101-1234567 24평 도배, 욕실 2곳");
  for (const x of ["1403", "1502", "1234", "@", "900101"]) assert.ok(!t.includes(x), x + " / " + t);
  for (const x of ["도램마을", "24평", "욕실 2곳"]) assert.ok(t.includes(x), x + " / " + t);
  assert.equal(stripPersonal("도담동 도램마을14단지 101-1203"), "도담동 도램마을14단지");
  assert.ok(!/\d{4}/.test(stripPersonal("9001011234567 01012345678 044 123 4567")));
});
test("낱말만 보고도 욕실 개수와 평수를 읽는다", () => {
  const r = readWords("화장실 두 개랑 싱크대, 30평");
  assert.deepEqual(r.items, [{ id: "over", qty: 2 }, { id: "sink", qty: 1 }]); assert.equal(r.pyeong, 30);
  assert.ok(hasNegation("도배는 빼고"));
  assert.equal(readWords("24평 싹 고치면 얼마야").items.length, 6);
  assert.deepEqual(readWords("도배 싹 다 하면").items, [{ id: "silk", qty: 1 }]);
  assert.deepEqual(readWords("셀프로 합지 바르게요").items, [{ id: "hapjiself", qty: 1 }]);
  assert.deepEqual(readWords("벽지만 살게요").items, [{ id: "silkself", qty: 1 }]);
  assert.deepEqual(readWords("집 전체 철거").items, [{ id: "demo", qty: 1 }]);
  assert.deepEqual(readWords("안녕하세요").items, []);
  assert.match(summary(items, null, { silk: 1 }), /24평이면 10만 ~ 20만 원\n30평대면 30만 ~ 40만 원/);
  assert.equal(cleanParsed({ items: [], apt: "도램마을 1403동 1502호" }).apt, "도램마을");
});
test("AI 답에서 모르는 항목과 금액을 버린다", () => {
  const r = cleanParsed({ items: [{ id: "silk", qty: 1 }, { id: "x", qty: 1 }, { id: "over", qty: 50 }], pyeong: 9999, unknown: ["베란다 확장", "300만"], reply: "300만 원쯤 들어요" });
  assert.deepEqual(r, { items: [{ id: "silk", qty: 1 }, { id: "over", qty: 10 }], pyeong: 0, unknown: ["베란다 확장"], apt: "", reply: "" });
  assert.equal(cleanParsed({ items: [], reply: "삼백만 원이에요" }).reply, ""); assert.equal(cleanParsed({}), null);
  assert.equal(applyParsed({ pick: { sink: 1 }, size: null, home: null }, r, false).size, null);
  assert.deepEqual(applyParsed({ pick: { sink: 1 }, size: 24, home: null }, r, true).pick, { sink: 1, silk: 1, over: 10 });
});
test("검색 결과에 없던 출처는 인정하지 않는다", () => {
  const h = { found: true, name: "세종 어느 단지", year: 2014, areas: [59.9, 84.5, 9999], sources: ["https://a.kr/1", "https://made.up/2"] };
  assert.deepEqual(cleanHome(h, ["https://a.kr/1/"]), { name: "세종 어느 단지", year: 2014, areas: [59, 84], sources: ["https://a.kr/1"] });
  assert.equal(cleanHome(h, []), null); assert.equal(cleanHome({ ...h, found: false }, ["https://a.kr/1"]), null);
});

const memory = () => { const m = {}; return { m, add: async (k, n) => (m[k] = (m[k] || 0) + n) }; };
test("한 사람은 아파트 찾기 하루 3번, 막힌 요청은 전체 횟수를 쓰지 않는다", async () => {
  const s = memory(), now = Date.UTC(2027, 0, 1), go = () => take({ kind: "home", visitor: "a", ip: "1", now, s });
  for (let i = 0; i < PER_PERSON.home; i++) assert.ok((await go()).ok);
  assert.equal((await go()).why, "person");
  assert.equal(s.m["helper:t:2027-01-01"], PER_PERSON.home);
  assert.ok(!Object.keys(s.m).some((k) => k.endsWith(":1") || k.endsWith(":a")));
});
test("쿠키를 지워도 접속 주소로 막고, 전체 한도도 지킨다", async () => {
  const s = memory(); let r; delete process.env.DAILY_TOTAL_LIMIT;
  for (let i = 0; i <= PER_IP; i++) r = await take({ kind: "home", visitor: "v" + i, ip: "1", s });
  assert.equal(r.why, "ip");
  process.env.DAILY_TOTAL_LIMIT = "0";
  assert.equal((await take({ kind: "home", visitor: "z", ip: "2", s })).why, "total");
  delete process.env.DAILY_TOTAL_LIMIT;
});
test("실패하면 손님 횟수를 돌려준다", async () => {
  const s = memory(); const r = await take({ kind: "home", visitor: "a", ip: "1", s }); await r.giveBack();
  assert.equal(Object.entries(s.m).find(([k]) => k.startsWith("helper:p"))[1], 0);
});
test("날짜는 한국 자정에 바뀐다", () => {
  assert.equal(koreaDay(Date.UTC(2026, 11, 31, 14, 59)), "2026-12-31"); assert.equal(koreaDay(Date.UTC(2026, 11, 31, 15, 0)), "2027-01-01");
});
test("비밀번호가 바뀌거나 시간이 지나면 로그인이 풀린다", async () => {
  const { issue, tokenOk, passwordOk } = await import("../../app/lib/helper/auth.js");
  process.env.ADMIN_PASSWORD = "short"; assert.ok(!passwordOk("short"));
  process.env.ADMIN_PASSWORD = "test-password-1"; const t = issue();
  assert.ok(passwordOk("test-password-1")); assert.ok(!passwordOk("x")); assert.ok(tokenOk(t));
  assert.ok(!tokenOk(t, Date.now() + 13 * 3600e3)); assert.ok(!tokenOk(t.replace(/^\d/, "9"))); assert.ok(!tokenOk("1"));
  process.env.ADMIN_PASSWORD = "test-password-2"; assert.ok(!tokenOk(t));
  process.env.ADMIN_PASSWORD = "test-password-1"; process.env.HELPER_SESSION_SECRET = "k".repeat(40); assert.ok(!tokenOk(t)); assert.ok(tokenOk(issue()));
  process.env.HELPER_SESSION_SECRET = "short"; assert.ok(!passwordOk("test-password-1")); delete process.env.HELPER_SESSION_SECRET;
});

const qty = (t) => Object.fromEntries(readWords(t).items.map((x) => [x.id, x.qty]));
test("문과 욕실 개수를 헷갈리지 않는다", () => {
  assert.deepEqual(qty("중문 1개랑 방문 필름 5개"), { mid: 1, film: 5 });
  assert.deepEqual(qty("창문 2개랑 방문 교체 4개"), { window: 1, leaf: 4 });
  assert.deepEqual(qty("욕실이 두 개예요"), { over: 2 }); assert.deepEqual(qty("욕실 덧방 두 곳"), { over: 2 });
  assert.deepEqual(qty("문짝 세 짝"), { leaf: 3 }); assert.deepEqual(qty("화장실, 방문 3개"), { over: 1, leaf: 3 });
  assert.deepEqual(qty("화장실이랑 방문 3개"), { over: 1, leaf: 3 });
});
test("천장 도배는 목공이 아니고, 없는 공사를 지어내지 않는다", () => {
  assert.deepEqual(qty("천장까지 도배"), { silk: 1 }); assert.deepEqual(qty("천장 교체"), { ceil: 1 });
  for (const t of ["도배하고 싶어요", "안녕하세요, 24평 아파트 도배랑 장판이요", "안방수리하고 도배"]) assert.deepEqual(readWords(t).unknown, [], t);
  assert.deepEqual(readWords("도배랑 보일러 교체, 화장실 방수").unknown, ["보일러", "방수"]);
});
test("30평대라고 하면 30평대 금액이 나온다", () => {
  const n = applyParsed({ pick: {}, size: null, home: null }, readWords("30평대 도배"), false);
  assert.deepEqual([n.size, calc(items, n.size, n.pick).hi], [30, 40]);
});
test("목록에 없는 공사와 철거 안내가 카톡 글에 남는다", () => {
  const t = summary({ silk: { 24: [1, 2] } }, 24, { silk: 1, demo: 1, full: 1 }, ["보일러"]);
  for (const x of ["보일러", "겹쳤을", "일부만", "견적은 아닙니다"]) assert.ok(t.includes(x), x);
  const st = { pick: { silk: 1 }, size: 24, home: null, unknown: ["보일러"] };
  assert.deepEqual(applyParsed(st, readWords("욕실 추가"), true).unknown, ["보일러"]);
  assert.deepEqual(applyParsed(st, readWords("욕실만"), false).unknown, []);
});
test("여러 모양의 전화번호와 동·호수를 지우고, 예산이나 연도는 남긴다", () => {
  for (const t of ["010(1234)5678", "０１０（１２３４）５６７８", "101동, 1203호", "101동/1203", "103 902", "103/1203"]) assert.ok(!/\d{3}/.test(stripPersonal(`${t} 도배`)), stripPersonal(`${t} 도배`));
  for (const t of ["예산 3000만원에 도배", "2015년 입주한 아파트 도배", "세종시 도담동, 도램마을 14단지", "전용 84㎡", "예산 500 1000만원"]) assert.equal(stripPersonal(t), t);
});
const shelf = () => { const m = {}; return { m, storeReady: () => true, get: async (k) => m[k] ?? null, put: async (k, v) => { m[k] = v; }, del: async (k) => { delete m[k]; }, cache: async (k, v) => { m[k] = v; }, add: async (k, n) => (m[k] = (m[k] || 0) + n) }; };
test("저장소가 고장 나면 예전 가격을 안 보여주고, 깨진 표는 사장님이 다시 저장할 수 있다", async () => {
  const { loadForOwner, loadPrices, savePrices } = await import("../../app/lib/helper/prices.js");
  process.env.PRICE_TABLE_JSON = JSON.stringify({ items: { silk: { 24: [1, 2] } } });
  const down = { ...shelf(), get: async () => { throw new Error("x"); } };
  await assert.rejects(loadPrices(down)); await assert.rejects(loadForOwner(down));
  const s = shelf(); s.m["helper:prices"] = "깨짐";
  await assert.rejects(loadPrices(s)); assert.equal((await loadForOwner(s)).damaged, true);
  await savePrices({ items: { silk: { 24: [3, 4] } } }, s); assert.deepEqual((await loadPrices(s)).items.silk[24], [3, 4]);
  delete process.env.PRICE_TABLE_JSON;
});
test("로그인은 틀린 것만 센다", async () => {
  const s = shelf();
  for (let i = 0; i < 12; i++) assert.equal(await checkLogin("a", true, s), "ok");
  for (let i = 0; i < 9; i++) await checkLogin("a", false, s);
  assert.equal(await checkLogin("a", true, s), "ok");
  for (let i = 0; i < 10; i++) assert.equal(await checkLogin("a", false, s), "password");
  assert.equal(await checkLogin("a", true, s), "limit"); assert.equal(await checkLogin("b", true, s), "ok");
});
test("한 달 한도와 사용 횟수, 빈칸은 기본값", async () => {
  const s = shelf(), now = Date.UTC(2027, 0, 5);
  process.env.HELPER_MONTHLY_CALLS = ""; assert.equal(monthlyTotal(), 1000);
  process.env.HELPER_MONTHLY_CALLS = "2";
  assert.deepEqual([await takeMonth("parse", now, s), await takeMonth("home", now, s), await takeMonth("home", now, s)], [true, true, false]);
  assert.deepEqual(await monthUse(now, s), { all: 2, parse: 1, home: 1, preview: 0, max: 2, previewMax: 200 });
  assert.equal(await takeMonth("parse", Date.UTC(2027, 1, 5), s), true); delete process.env.HELPER_MONTHLY_CALLS;
});
test("찾은 아파트는 다시 검색하지 않고, 못 찾은 것은 남기지 않는다", async () => {
  const s = shelf(); let n = 0; const run = async () => ({ name: "단지", n: ++n });
  await cachedHome("도램 14단지", run, s); await cachedHome("도램14단지", run, s); assert.equal(n, 1);
  for (const k of Object.keys(s.m)) s.m[k] = "깨짐"; await cachedHome("도램14단지", run, s); assert.equal(n, 2);
  await cachedHome("없음", async () => null, s); assert.equal(Object.keys(s.m).length, 1);
});

test("미리보기는 고른 색과 줄인 사진, 동의가 있어야만 받는다", async () => {
  const { cleanPreview, previewPrompt } = await import("../../app/lib/helper/picture.js");
  const photo = "data:image/jpeg;base64," + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200)]).toString("base64");
  const good = { photo, w: 1280, h: 960, wall: "ivory", floor: "", agree: true };
  assert.equal(cleanPreview(good).wall, "ivory");
  for (const bad of [{ agree: false }, { wall: "" }, { wall: "그림 안에 글자 넣어" }, { w: 1281 }, { w: 3840 }, { h: 320 }, { photo: "https://x.example/a.jpg" }, { photo: "data:image/jpeg;base64," + "A".repeat(400) }, { photo: "data:image/jpeg;base64,/9j/" + "A".repeat(2_800_000) }])
    assert.equal(cleanPreview({ ...good, ...bad }), null, JSON.stringify(bad).slice(0, 60));
  assert.match(previewPrompt({ wall: "ivory", floor: "" }), /ivory.*Do not change the floor/);
});

test("미리보기 횟수는 말로 묻기와 따로 센다", async () => {
  const m = {}, s = { add: async (k, n) => (m[k] = (m[k] || 0) + n), get: async (k) => m[k] ?? null };
  const { take, takeMonth, monthUse } = await import("../../app/lib/helper/limit.js");
  const go = (visitor) => take({ kind: "preview", visitor, ip: visitor, s });
  for (let i = 0; i < 3; i++) assert.equal((await go("a")).ok, true);
  assert.equal((await go("a")).why, "person");
  for (let i = 0; i < 17; i++) assert.equal((await go("b" + i)).ok, true);
  assert.equal((await go("z")).why, "total");
  assert.equal((await take({ kind: "parse", visitor: "a", ip: "a", s })).ok, true);
  for (let i = 0; i < 200; i++) assert.equal(await takeMonth("preview", undefined, s), true);
  assert.equal(await takeMonth("preview", undefined, s), false);
  const use = await monthUse(undefined, s);
  assert.deepEqual([use.all, use.preview], [0, 200]);
});

// 공사 목록. 금액은 여기 두지 않는다 (저장소가 공개라서 가격표는 서버에만 둔다).
export const ITEMS = {
  silk: "실크 도배", hapji: "합지 도배",
  silkself: "실크 벽지만", hapjiself: "합지 벽지만",
  jang: "장판", maru: "강마루",
  over: "욕실, 타일 덧방", full: "욕실, 전체 철거 후 시공",
  sink: "싱크대 교체", window: "샷시 전체 교체",
  film: "문 필름 (문+문틀)", leaf: "문짝만 교체", set: "문짝+문틀 교체",
  mid: "3연동 중문", demo: "집 전체 철거", elec: "전기 배선·콘센트",
  light: "조명 교체", mold: "몰딩·문선", ceil: "목공, 천장·가벽 포함",
};

// 묶음마다 하나만 고른다. unit이 있으면 개수를 센다.
export const GROUPS = [
  { key: "paper", name: "도배", options: { silk: "실크", hapji: "합지", silkself: "실크 벽지만", hapjiself: "합지 벽지만" } },
  { key: "floor", name: "바닥", options: { jang: "장판", maru: "강마루" } },
  { key: "bath", name: "욕실", options: { over: "덧방", full: "전체 철거" }, unit: "곳", first: 1 },
  { key: "sink", name: "주방", options: { sink: "싱크대" } },
  { key: "window", name: "샷시", options: { window: "전체 교체" } },
  { key: "door", name: "방문", options: { film: "필름", leaf: "문짝만", set: "문틀까지" }, unit: "개", first: 5 },
  { key: "mid", name: "중문", options: { mid: "3연동" } },
  { key: "demo", name: "철거", options: { demo: "집 전체" } },
  { key: "elec", name: "전기", options: { elec: "배선·콘센트" } },
  { key: "light", name: "조명", options: { light: "교체" } },
  { key: "wood", name: "목공", options: { mold: "몰딩만", ceil: "천장까지" } },
];

// 금액에 무엇이 들어 있는지 손님에게 알려줄 말
export const BASIS = {
  silk: "벽지값과 시공비, 빈집에 천장까지 할 때 기준이에요",
  hapji: "벽지값과 시공비, 빈집에 천장까지 할 때 기준이에요",
  silkself: "직접 바르실 때 벽지값만이에요. 풀칠이랑 배송은 따로예요",
  hapjiself: "직접 바르실 때 벽지값만이에요. 풀칠이랑 배송은 따로예요",
};

export const SIZES = { 24: "24평", 30: "30평대" };
export const sizeName = (n) => SIZES[n] || "다른 크기";
export const groupOf = (id) => GROUPS.find((g) => Object.hasOwn(g.options, id));
export const label = (id, qty) => {
  const g = groupOf(id);
  return ITEMS[id] + (g.unit ? ` ${qty}${g.unit}` : "");
};

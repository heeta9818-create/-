// 미리보기에서 고를 수 있는 색. [손님에게 보이는 이름, 단추 색, AI에게 줄 설명]
export const WALLS = {
  white: ["흰색", "#f6f5f1", "plain matte white wallpaper"],
  ivory: ["아이보리", "#efe6d2", "plain warm ivory wallpaper"],
  beige: ["베이지", "#d9c8ad", "plain soft beige wallpaper"],
  gray: ["연회색", "#cfd0cf", "plain light gray wallpaper"],
  green: ["쑥색", "#aab39b", "plain muted sage green wallpaper"],
};
export const FLOORS = {
  light: ["밝은 나무", "#d8b98c", "light oak wood-pattern flooring"],
  dark: ["진한 나무", "#7d5637", "dark walnut wood-pattern flooring"],
  tile: ["회색 타일", "#b3b2ae", "large light gray stone-tile pattern flooring"],
};
export const LONG = 1280;
// 긴 쪽 1280, 짧은 쪽은 640~1280. 그림 AI가 16의 배수만 받는다.
export const goodSize = (w, h) => [w, h].every((n) => Number.isInteger(n) && n % 16 === 0 && n >= LONG / 2) && Math.max(w, h) === LONG;

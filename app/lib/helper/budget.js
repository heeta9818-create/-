import { createHash } from "node:crypto";
import { koreaDay } from "./limit.js";
import * as store from "./store.js";

const number = (key, fallback) => {
  const n = Number(process.env[key] ?? fallback);
  if (!Number.isSafeInteger(n) || n < 0) throw new Error("AI 예산 설정 오류");
  return n;
};
// 실제 청구액이 아니라 요청별로 미리 정해 둔 보수적 예산을 차감한다.
export async function reserve(kind, s = store, day = koreaDay()) {
  const month = day.slice(0,7);
  const cost = number(kind === "home" ? "HELPER_HOME_WON" : "HELPER_PARSE_WON", 0);
  const daily = number("HELPER_DAILY_WON",0), monthly = number("HELPER_MONTHLY_WON",0);
  if ((daily || monthly) && !cost) return false;
  const limits = [
    ["requests:"+month,1,number("HELPER_MONTHLY_CALLS",1000),35],
    ["won:"+day,cost,daily,2], ["won:"+month,cost,monthly,35]
  ];
  const held = [];
  for (const [key,by,max,days] of limits) {
    if (!max && key.startsWith("won:")) continue;
    const args = ["helper:budget:"+key,by,days*86400];
    held.push(args);
    if (await s.add(...args)>max) {
      await Promise.all(held.map(([k,n,t])=>s.add(k,-n,t)));
      return false;
    }
  }
  return true;
}
export async function cachedHome(text, run, s = store) {
  const key = "helper:home:v1:"+createHash("sha256").update(text.replace(/\s+/g,"").toLowerCase()).digest("hex");
  const hit = await s.get(key);
  if (hit) return JSON.parse(hit);
  const result = await run();
  if (result) await s.cache(key,JSON.stringify(result),86400*7).catch(()=>{});
  return result;
}
export async function trackUsage(usage, kind, s = store) {
  const numbers = {input:usage?.input_tokens, output:usage?.output_tokens, search:usage?.server_tool_use?.web_search_requests};
  await Promise.all(Object.entries(numbers).filter(([,n])=>Number.isSafeInteger(n)&&n>0)
    .map(([name,n])=>s.add("helper:usage:"+koreaDay()+":"+kind+":"+name,n,35*86400)));
}

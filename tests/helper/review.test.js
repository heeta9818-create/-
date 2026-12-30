import test from "node:test";
import assert from "node:assert/strict";
import {readWords,stripPersonal,safeHome,unsafeText,applyParsed} from "../../app/lib/helper/text.js";
import {toSize,summary,calc,checkTable} from "../../app/lib/helper/calc.js";
import {checkLogin} from "../../app/lib/helper/limit.js";
import {cachedHome,reserve,trackUsage} from "../../app/lib/helper/budget.js";
import {loadPrices,savePrices} from "../../app/lib/helper/prices.js";

function memory(){
  const map=new Map();
  return {map, get:async k=>map.get(k),del:async k=>map.delete(k),
    add:async(k,n)=>{const v=(map.get(k)||0)+n;map.set(k,v);return v;},
    cache:async(k,v)=>map.set(k,v)};
}
test("천장 도배와 목공을 구분하고 방문 개수를 읽는다",()=>{
  assert.deepEqual(readWords("천장까지 도배").items,[{id:"silk",qty:1}]);
  assert.deepEqual(readWords("천장 목공").items,[{id:"ceil",qty:1}]);
  assert.equal(readWords("방문 2개 교체").items[0].qty,2);
  assert.equal(readWords("문짝 세 짝").items[0].qty,3);
});
test("미등록 공사, 조건과 중복 철거가 복사 내용에 남는다",()=>{
  const x=applyParsed({size:24},readWords("도배랑 보일러 교체"),false);
  const table={silk:{24:[1,2]}};
  assert.deepEqual(calc(table,24,x.pick,x.unknown).missing,["보일러"]);
  const text=summary(table,24,{...x.pick,demo:1,full:2},x.unknown,["거주 중"]);
  for(const word of ["보일러","거주 중","중복","일부만"])assert.ok(text.includes(word));
});
test("다양한 동호수와 전화번호를 제거하고 의심 문장을 차단한다",()=>{
  for(const value of ["101동, 1203호","101동/1203","010(0000)0000","101동 1203 34평","０１０（００００）００００"]){
    assert.doesNotMatch(stripPersonal(value),/101|1203|0000/);
  }
  assert.ok(unsafeText("상세 12345"));
  assert.ok(!safeHome("메일 @"));
  assert.ok(safeHome("도담동 도램마을 14단지"));
  assert.equal(stripPersonal("전용 84㎡"),"전용 84㎡");
});
test("평형 경계와 미등록 구간",()=>{
  assert.deepEqual([19,20,25,26,30,31,35,36,40,41].map(toSize),[0,24,24,28,28,30,30,38,38,41]);
  const {table}=checkTable({items:{silk:{24:[10,20],30:[30,40],41:[50,60]}}});
  assert.equal(calc(table.items,38,{silk:1}).hi,0);
  assert.equal(calc(table.items,41,{silk:1}).hi,60);
});
test("저장소 장애나 손상 시 예전 가격과 덮어쓰기 차단",async()=>{
  let writes=0;
  for(const get of [async()=>{throw Error()},async()=>"invalid"]){
    const store={storeReady:()=>true,get,put:async()=>writes++};
    await assert.rejects(loadPrices(store));await assert.rejects(savePrices({},store));
  }
  assert.equal(writes,0);
});
test("정상 로그인은 실패 누적을 지우고 연속 실패만 제한",async()=>{
  const s=memory();
  for(let i=0;i<12;i++)assert.equal(await checkLogin("a",true,s),"ok");
  for(let i=0;i<9;i++)await checkLogin("a",false,s);
  assert.equal(await checkLogin("a",true,s),"ok");
  for(let i=0;i<10;i++)assert.equal(await checkLogin("a",false,s),"password");
  assert.equal(await checkLogin("a",true,s),"limit");
});
test("단지 검색 재사용과 사용량 집계",async()=>{
  let count=0;const s=memory(),run=async()=>({name:"단지",count:++count});
  await cachedHome("도램 14단지",run,s);await cachedHome("도램14단지",run,s);
  assert.equal(count,1);
  await trackUsage({input_tokens:25,output_tokens:5,server_tool_use:{web_search_requests:2}},"home",s);
  assert.deepEqual([...s.map.values()].slice(1),[25,5,2]);
});
test("일별 한도와 월별 한도가 별도로 작동한다",async()=>{
  const s=memory();
  const env={HELPER_HOME_WON:"100",HELPER_DAILY_WON:"100",HELPER_MONTHLY_WON:"200"};
  const before={...process.env};
  try{
    Object.assign(process.env,env);
    for(const [day,ok] of [["01-01",true],["01-01",false],["01-02",true],["01-03",false],["02-01",true]])
      assert.equal(await reserve("home",s,"2027-"+day),ok);
  }finally{for(const k of Object.keys(env))if(before[k]==null)delete process.env[k];else process.env[k]=before[k];}
});

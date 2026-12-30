// Run after npm run build with playwright-core and Chrome installed.
const { chromium } = require("playwright-core");
const http = require("node:http");
const assert = require("node:assert/strict");
const {spawn} = require("node:child_process");
const {randomUUID} = require("node:crypto");
const db = new Map();
let failed=false, aiCalls=0;
const mock=http.createServer(async(req,res)=>{
  let raw="";
  for await (const chunk of req) raw+=chunk;
  const data=JSON.parse(raw);
  res.setHeader("Content-Type","application/json");
  if(!Array.isArray(data)){
    aiCalls++;
    const answer={items:[{id:"silk",qty:1}],unknown:["보일러"],reply:"",pyeong:0};
    res.end(JSON.stringify({content:[{type:"text",text:JSON.stringify(answer)}],stop_reason:"end_turn",usage:{input_tokens:9,output_tokens:3}}));return;
  }
  const [cmd,k,v]=data;
  if(failed && k==="helper:prices"){res.statusCode=503;return res.end("{}")}
  if(cmd==="SET")db.set(k,v);
  if(cmd==="DEL")db.delete(k);
  if(cmd==="INCRBY")db.set(k,(db.get(k)||0)+v);
  res.end(JSON.stringify({result:db.get(k)??null}));
});
(async()=>{
 await new Promise(r=>mock.listen(0,"127.0.0.1",r));
 const backend="http://127.0.0.1:"+mock.address().port;
 const url="http://127.0.0.1:35149";
 const password=randomUUID();
 const env={...process.env,NODE_ENV:"production",NEXT_TELEMETRY_DISABLED:"1",ADMIN_PASSWORD:password,HELPER_SESSION_SECRET:randomUUID(),ANTHROPIC_BASE_URL:backend,ANTHROPIC_API_KEY:"mock",UPSTASH_REDIS_REST_URL:backend,UPSTASH_REDIS_REST_TOKEN:"mock",PRICE_TABLE_JSON:JSON.stringify({items:{silk:{24:[10,20]},over:{24:[1,2]}}})};
 const server=spawn(process.execPath,[require.resolve("next/dist/bin/next"),"start","-H","127.0.0.1","-p","35149"],{env,stdio:"inherit",windowsHide:true});
 let browser;
 try{
  for(let i=0;i<60;i++){
    if(server.exitCode!==null)throw Error("Server failed");
    if(await fetch(url+"/api/helper/info").then(r=>r.ok).catch(()=>false))break;
    await new Promise(r=>setTimeout(r,200));
  }
  browser=await chromium.launch({channel:"chrome"});
  const page=await browser.newPage({viewport:{width:360,height:800}});
  page.setDefaultTimeout(4000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.context().route("**/*",r=>r.request().url().startsWith(url+"/")?r.continue():r.abort());
  await page.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{value:{writeText:async t=>{window.copy=t}}}));
  const click=name=>page.getByRole("button",{name,exact:true}).click();
  await page.goto(url+"/helper");
  await page.waitForSelector("#addr");
  await click("20~25평");
  await page.locator('[data-bath="0"] rect').click();
  await page.locator('[data-bath="1"] rect').click();
  assert.equal(await page.locator("output").innerText(),"2곳");
  await click("되돌리기");await page.reload();await page.waitForSelector("#addr");
  assert.equal(await page.locator("output").innerText(),"1곳");
  await page.fill("#wish","도배랑 보일러 교체");await click("항목 찾기");
  await click("네, 맞아요");assert.equal(aiCalls,1);
  await click("집 전체");await click("전체 철거");await click("천장 포함");
  await page.locator("a[href*='kakao']").evaluate(a=>{a.addEventListener("click",e=>e.preventDefault());a.click()});
  const copied=await page.evaluate(()=>window.copy);
  for(const word of ["보일러","중복","천장 포함","일부만"])assert.ok(copied.includes(word),copied);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),360);
  await page.goto(url+"/helper/admin");
  await page.fill("#pw",password);await click("로그인");
  await page.fill("#silk-2","35");await page.fill("#silk-3","45");await click("저장");
  await page.getByText(/저장했습니다/).waitFor();
  assert.deepEqual(JSON.parse(db.get("helper:prices")).items.silk[28],[35,45]);
  failed=true;
  await click("저장");await page.getByText(/저장이 안/).waitFor();
  await page.goto(url+"/helper");await page.getByText(/가격을 못 불러/).waitFor();
  failed=false;
  await page.route("**/api/helper/info",async route=>route.fulfill({json:{ai:false,prices:{items:{silk:{24:[10,20]}}}}}));
  await page.reload();
  await click("다 지우기");
  await page.fill("#wish","천장까지 도배랑 방문 2개 교체");await click("항목 찾기");await click("네, 맞아요");
  assert.equal(await page.locator("output").innerText(),"2개");
  assert.doesNotMatch(await page.locator("section[aria-labelledby=h-sum]").innerText(),/목공/);
  assert.equal(aiCalls,1);
  assert.deepEqual(errors,[]);
  console.log("PASS mobile, AI, clipboard, undo, admin, price outage");
 }finally{await browser?.close();server.kill();mock.close();mock.closeAllConnections()}
})().catch(e=>{console.error(e);process.exitCode=1});

"use client";

import { useEffect, useState } from "react";
import s from "./admin.module.css";
import { ITEMS } from "../../lib/helper/catalog";
import { checkTable } from "../../lib/helper/calc";

const API = "/api/helper/admin";
const call = async (method, body) => {
  const res = await fetch(API, { method, cache: "no-store", ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
};
const toForm = (items) => Object.fromEntries(Object.keys(ITEMS).map((id) => {
  const r = items[id] || {};
  return [id, { v: [r[24]?.[0], r[24]?.[1], r[30]?.[0], r[30]?.[1]].map((n) => (n == null ? "" : String(n))), low: Boolean(r.low), web: Boolean(r.web) }];
}));
const NAMES = ["24평 최소", "24평 최대", "30평대 최소", "30평대 최대"];

export default function Admin() {
  const [form, setForm] = useState(null);
  const [state, setState] = useState("load");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  const [updated, setUpdated] = useState("");
  const [use, setUse] = useState(null);
  const open = (r) => {
    setForm(toForm(r.prices.items)); setUpdated(r.prices.updated); setUse(r.use); setState("edit"); setPw("");
    setMsg(r.damaged ? "저장된 가격표가 깨져서 손님 화면에 가격이 안 나가고 있어요. 가격을 다시 넣거나 파일을 불러와서 저장해 주세요." : "");
  };

  useEffect(() => {
    call("GET").then((r) => (r.prices ? open(r) : setState(r.ready ? "login" : "off"))).catch(() => { setState("login"); setMsg("연결이 안 돼요. 새로고침 해주세요."); });
  }, []);

  async function login(e) {
    e.preventDefault();
    const r = await call("POST", { password: pw }).catch(() => ({}));
    if (r.prices) return open(r);
    setMsg(r.error === "password" ? "비밀번호가 달라요." : r.error === "limit" ? "너무 많이 틀렸어요. 15분 뒤에 다시 해주세요." : "지금은 로그인이 안 돼요.");
  }

  function build() {
    const items = {}, bad = [];
    for (const [id, { v, low, web }] of Object.entries(form)) {
      const n = v.map((x) => (x.replace(/[,\s]/g, "") === "" ? null : Number(x.replace(/[,\s]/g, ""))));
      const row = {};
      [[24, 0], [30, 2]].forEach(([size, i]) => {
        if (n[i] === null && n[i + 1] === null) return;
        row[size] = [n[i], n[i + 1]];
      });
      const { errors } = checkTable({ items: { [id]: row } });
      bad.push(...errors);
      if (row[24] || row[30]) items[id] = { ...row, ...(low ? { low } : {}), ...(web ? { web } : {}) };
    }
    return { items, bad };
  }

  async function save(e) {
    e.preventDefault();
    const { items, bad } = build();
    if (bad.length) return setMsg(`다시 봐주세요: ${bad.join(", ")}. 최소와 최대를 둘 다 넣고, 최소가 더 작아야 해요.`);
    const r = await call("PUT", { items }).catch(() => ({}));
    if (r.prices) { setUpdated(r.prices.updated); return setMsg("저장했어요. 손님 화면에 바로 나와요."); }
    if (r.error === "login") { setState("login"); return setMsg("로그인이 풀렸어요. 다시 로그인하면 저장된 가격부터 보여요."); }
    setMsg("저장이 안 됐어요. 잠시 뒤에 다시 눌러주세요.");
  }

  async function readFile(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      const { table, errors } = checkTable(JSON.parse(await f.text()));
      if (!table) return setMsg(`파일에 틀린 곳이 있어요: ${errors.join(", ")}`);
      setForm(toForm(table.items));
      setMsg("파일을 불러왔어요. 확인하고 저장을 눌러야 손님 화면에 나와요.");
    } catch { setMsg("가격 파일이 아니에요."); }
  }

  const edit = (id, i, value) => setForm((f) => ({ ...f, [id]: { ...f[id], v: f[id].v.map((x, k) => (k === i ? value : x)) } }));

  return (
    <main className={s.page}>
      <h1>가격표 고치기</h1>
      {state === "off" && <p>아직 비밀번호나 저장소가 연결되지 않았어요. 설정 방법은 docs/helper-setup.md에 있어요.</p>}
      {state === "login" && (
        <form onSubmit={login} className={s.login}>
          <label htmlFor="pw">비밀번호</label>
          <input id="pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <button type="submit">로그인</button>
        </form>
      )}
      {state === "edit" && (
        <form onSubmit={save}>
          <p>단위는 만 원이에요. 비워두면 손님 화면에 가격이 안 나와요.{updated ? ` 마지막으로 고친 날: ${updated}` : ""}</p>
          {use && <p>이번 달 AI 사용: 말로 묻기 {use.parse}번, 아파트 찾기 {use.home}번. 한 달 {use.max.toLocaleString("ko-KR")}번까지예요. 미리보기 그림은 {use.preview}장, 한 달 {use.previewMax.toLocaleString("ko-KR")}장까지예요.</p>}
          <label className={s.file}>가격 파일 불러오기 <input type="file" accept=".json,application/json" onChange={readFile} /></label>
          {Object.entries(form).map(([id, r]) => (
            <fieldset key={id}>
              <legend>{ITEMS[id]}</legend>
              <div className={s.nums}>
                {NAMES.map((n, i) => (
                  <label key={n}>{n}<input id={`${id}-${i}`} inputMode="decimal" value={r.v[i]} onChange={(e) => edit(id, i, e.target.value)} /></label>
                ))}
              </div>
              <label className={s.low}><input type="checkbox" checked={r.low} onChange={(e) => setForm((f) => ({ ...f, [id]: { ...f[id], low: e.target.checked } }))} /> 집마다 가격 차이가 크다고 알리기</label>
              <label className={s.low}><input type="checkbox" checked={r.web} onChange={(e) => setForm((f) => ({ ...f, [id]: { ...f[id], web: e.target.checked } }))} /> 인터넷 시세라고 알리기 (우리 가게 가격이면 끄기)</label>
            </fieldset>
          ))}
          <div className={s.bar}>
            <button type="submit">저장</button>
            <button type="button" className={s.out} onClick={async () => { await call("DELETE").catch(() => {}); setState("login"); setForm(null); setMsg("로그아웃했어요."); }}>로그아웃</button>
          </div>
        </form>
      )}
      <p role="status" className={s.msg}>{msg}</p>
    </main>
  );
}

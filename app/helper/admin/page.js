"use client";

import { useEffect, useState } from "react";
import s from "./admin.module.css";
import { ITEMS, sizeKeys, sizeName } from "../../lib/helper/catalog";
import { checkTable } from "../../lib/helper/calc";

const API = "/api/helper/admin";
const call = async (method, body) => {
  const res = await fetch(API, { method, cache: "no-store", ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
};
const toForm = (items) => Object.fromEntries(Object.keys(ITEMS).map((id) => {
  const r = items[id] || {};
  return [id, { v: sizeKeys.flatMap(k => r[k] || [null, null]).map((n) => (n == null ? "" : String(n))), low: Boolean(r.low) }];
}));
const NAMES = sizeKeys.flatMap(k => [sizeName(k)+" 최소",sizeName(k)+" 최대"]);

export default function Admin() {
  const [form, setForm] = useState(null);
  const [state, setState] = useState("load");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  const [updated, setUpdated] = useState("");
  const open = (p) => { setForm(toForm(p.items)); setUpdated(p.updated); setState("edit"); setPw(""); };

  useEffect(() => {
    call("GET").then((r) => (r.prices ? open(r.prices) : setState(r.ready ? "login" : "off"))).catch(() => { setState("login"); setMsg("연결이 안 돼요. 새로고침 해주세요."); });
  }, []);

  async function login(e) {
    e.preventDefault();
    const r = await call("POST", { password: pw }).catch(() => ({}));
    if (r.prices) { setMsg(""); return open(r.prices); }
    setMsg(r.error === "password" ? "비밀번호가 달라요." : r.error === "limit" ? "로그인 시도가 많습니다. 15분 뒤에 다시 시도해 주세요." : "지금은 로그인이 안 돼요.");
  }

  function build() {
    const items = {}, bad = [];
    for (const [id, { v, low }] of Object.entries(form)) {
      const n = v.map((x) => (x.replace(/[,\s]/g, "") === "" ? null : Number(x.replace(/[,\s]/g, ""))));
      const row = {};
      sizeKeys.forEach((size, index) => {
        const i = index * 2;
        if (n[i] === null && n[i + 1] === null) return;
        row[size] = [n[i], n[i + 1]];
      });
      const { errors } = checkTable({ items: { [id]: row } });
      bad.push(...errors);
      if (sizeKeys.some(k => row[k])) items[id] = { ...row, ...(low ? { low } : {}) };
    }
    return { items, bad };
  }

  async function save(e) {
    e.preventDefault();
    const { items, bad } = build();
    if (bad.length) return setMsg(`다시 봐주세요: ${bad.join(", ")}. 최소와 최대를 둘 다 넣고, 최소가 더 작아야 해요.`);
    const r = await call("PUT", { items }).catch(() => ({}));
    if (r.prices) { setUpdated(r.prices.updated); return setMsg("저장했습니다. 손님 화면을 새로고침하면 반영됩니다."); }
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
      {state === "off" && <p>가격표를 열 수 없습니다. 저장소와 관리자 설정을 확인해 주세요.</p>}
      {state === "login" && (
        <form onSubmit={login} className={s.login}>
          <label htmlFor="pw">비밀번호</label>
          <input id="pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <button type="submit">로그인</button>
        </form>
      )}
      {state === "edit" && (
        <form onSubmit={save}>
          <p>기존 24평 가격은 20~25평, 30평대 가격은 31~35평에 표시됩니다. 변경된 구간을 확인해 주세요. 단위는 만 원이에요. 비워두면 손님 화면에 가격이 안 나와요.{updated ? ` 마지막으로 고친 날: ${updated}` : ""}</p>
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

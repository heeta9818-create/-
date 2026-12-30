"use client";

import { useEffect, useRef, useState } from "react";
import Plan from "./Plan";
import s from "./helper.module.css";
import { GROUPS, SIZES, sizeKeys, label, sizeName } from "../lib/helper/catalog";
import { areaSize, calc, choose, cleanPick, overlap, range, summary, toggle } from "../lib/helper/calc";
import { applyParsed, hasNegation, readWords, stripPersonal, unsafeText, safeHome } from "../lib/helper/text";

const KAKAO = "https://pf.kakao.com/_kbxfxmX/chat";
const TEL = "010-9702-9818";
const conditions = [
  ["거주 상태", "빈집", "거주 중"], ["확장 여부", "확장", "미확장", "모름"],
  ["도배 범위", "천장 포함", "천장 제외"], ["기존 자재 철거", "필요", "불필요", "모름"]
];
const bathCount = p => p.over || p.full || 0;
const START = { unknown: [], baths: [], factors: {}, size: null, pick: {}, home: null, say: "" };
const SAVE = "helper-choice";

async function post(url, body) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return res.ok ? data : { error: data.error || "failed", why: data.why };
}
const limitText = (why) => (why === "person" ? "오늘의 자동 검색 횟수를 모두 사용했어요." : "자동 검색 한도에 도달했어요.");

export default function Helper() {
  const [info, setInfo] = useState(null);
  const [st, setSt] = useState(START);
  const [past, setPast] = useState([]);
  const [addr, setAddr] = useState("");
  const [homeMsg, setHomeMsg] = useState("");
  const [wish, setWish] = useState("");
  const [guess, setGuess] = useState(null);
  const [busy, setBusy] = useState("");
  const [copied, setCopied] = useState("");
  const wishRef = useRef(null);
  const now = useRef(st);
  now.current = st;

  const load = () => {
    setInfo(null);
    fetch("/api/helper/info", { cache: "no-store" }).then((r) => { if (!r.ok) throw 0; return r.json(); }).then(setInfo).catch(() => setInfo({ failed: true }));
  };
  useEffect(() => {
    load();
    // 카톡에 다녀와도 고른 게 남아 있게 한다.
    try {
      const d = JSON.parse(sessionStorage.getItem(SAVE));
      if (d) {
        const pick = cleanPick(d.pick);
        setSt({ ...START, size: [0, ...sizeKeys].includes(d.size) ? d.size : null, pick,
          baths: Array.isArray(d.baths) ? d.baths : [0,1].slice(0,bathCount(pick)),
          unknown: Array.isArray(d.unknown) ? d.unknown.filter(v=>typeof v==="string") : [],
          factors: d.factors || {} });
      }
    } catch {}
  }, []);

  const persist = ({size, pick, unknown, baths, factors}) => {
    try { sessionStorage.setItem(SAVE, JSON.stringify({ size, pick, unknown, baths, factors })); } catch {}
  };
  const set = (next) => {
    const full = { ...now.current, say: "", ...next };
    if (next.pick && !next.baths && bathCount(next.pick) !== bathCount(now.current.pick))
      full.baths = [0,1].slice(0,bathCount(next.pick));
    const prev = now.current;
    setPast((p) => [...p.slice(-29), prev]);
    setSt(full); setGuess(null); setCopied("");
    persist(full);
  };
  const undo = () => { if (past.length) { setSt(past.at(-1)); persist(past.at(-1)); setCopied(""); setPast(past.slice(0, -1)); setGuess(null); } };
  const tell = (say) => setSt((x) => ({ ...x, say }));

  const items = info?.prices?.items || {};
  const hasPrices = Object.keys(items).length > 0;
  const c = calc(items, st.size, st.pick, st.unknown);
  const selected = conditions.flatMap(([key,...opts]) => opts.includes(st.factors[key]) && (key !== "도배 범위" || st.pick.silk || st.pick.hapji) ? [key+" "+st.factors[key]] : []);
  const onBath = i => {
    if (bathCount(st.pick)>2) return tell("욕실이 3곳 이상이면 아래 수량 버튼으로 변경해 주세요.");
    const baths = st.baths.includes(i) ? st.baths.filter(x=>x!==i) : [...st.baths,i];
    const qty = Math.max(0,bathCount(st.pick)-st.baths.length)+baths.length;
    set({ baths, pick: choose(st.pick, st.pick.full ? "full" : "over", qty) });
  };
  const max = Math.max(1, ...c.rows.map((r) => r.hi || 0));

  const tap = (key) => {
    const g = GROUPS.find((x) => x.key === key);
    const on = Object.keys(g.options).find((id) => st.pick[id]);
    set({ pick: toggle(st.pick, on || Object.keys(g.options)[0]) });
  };

  async function findHome(e) {
    e.preventDefault();
    const text = stripPersonal(addr);
    setAddr(text);
    if (!text) return setHomeMsg("아파트 이름을 적어주세요.");
    if (!safeHome(text)) return setHomeMsg("동네와 단지 이름만 입력해 주세요.");
    const before = now.current;
    setBusy("home"); setHomeMsg("찾고 있어요. 1분 가까이 걸릴 때도 있어요.");
    const r = await post("/api/helper/home", { text }).catch(() => ({ error: "failed" }));
    setBusy("");
    if (r.error) return setHomeMsg(`${r.error === "limit" ? limitText(r.why) : "지금은 못 찾겠어요."} 위에서 크기를 직접 골라주세요.`);
    if (!r.result) return setHomeMsg("어느 아파트인지 못 찾았어요. 동네 이름을 같이 적어보시거나, 위에서 크기를 골라주세요.");
    setHomeMsg("");
    if (now.current !== before) return set({ home: { ...r.result, area: 0 } });
    set({ home: { ...r.result, area: 0 }, size: null });
  }

  function confirmPick(next) {
    const parts = [next.size===null ? "" : sizeName(next.size), ...Object.entries(next.pick).map(([id,q])=>label(id,q)), ...next.unknown.map(x=>x+" (별도 상담)")];
    setGuess({ next, text: parts.filter(Boolean).join(", ") || "선택한 공사 없음" });
  }
  async function readWish(e) {
    e.preventDefault();
    const text = stripPersonal(wish), cut = text !== wish.replace(/\s+/g, " ").trim();
    setWish(text); setGuess(null);
    if (!text) return tell("고치고 싶은 곳을 적어주세요.");
    const before = now.current;
    let r = { error: "off" };
    if (unsafeText(text)) return tell("연락처와 상세 주소를 빼고 다시 입력해 주세요.");
    if (info?.ai) {
      setBusy("wish"); tell("공사 내용을 확인하고 있어요.");
      r = await post("/api/helper/parse", { text, pick: before.pick, size: before.size }).catch(() => ({ error: "failed" }));
      setBusy("");
      if (wishRef.current?.value !== text) return tell("입력 내용이 바뀌었습니다. 항목 찾기를 다시 눌러 주세요.");
      if (now.current.pick !== before.pick || now.current.size !== before.size) return tell("그사이에 다른 걸 고르셔서 그대로 뒀어요. 한 번 더 눌러주세요.");
    }
    if (r.result) {
      const next = applyParsed(before, r.result, false);
      if (/추가|더해|바꿔/.test(text)) next.unknown = [...new Set([...before.unknown,...next.unknown])];
      tell((cut ? "입력에서 개인정보로 보이는 부분을 지웠어요. " : "") + (r.result.reply || "공사와 수량을 확인해 주세요."));
      return confirmPick(next);
    }
    const why = r.error === "limit" ? `${limitText(r.why)} ` : "";
    const w = readWords(text);
    if (hasNegation(text) || (!w.items.length && !w.pyeong && !w.unknown.length)) return tell(`${why}이 말은 제가 잘못 알아들을 것 같아요. 버튼으로 골라주세요.`);
    const next = applyParsed(before, w, /추가|더해|바꿔|바꾸면/.test(text));
    tell(`${why}아래 항목만 계산합니다. 빠진 공사와 수량을 확인해 주세요.`);
    confirmPick(next);
  }

  const onKakao = () => {
    if (!c.rows.length && !st.unknown.length) return;
    // 카톡 창이 열리는 걸 막지 않게 기다리지 않는다.
    const p = navigator.clipboard?.writeText(summary(items, st.size, st.pick, st.unknown, selected));
    if (p) p.then(() => setCopied("고른 내용을 복사해 뒀어요. 카톡 창에 붙여넣기 하시면 돼요."), () => setCopied("복사가 안 됐어요. 화면을 캡처해서 보내주세요."));
    else setCopied("복사가 안 됐어요. 화면을 캡처해서 보내주세요.");
  };

  const total = !c.rows.length ? (st.unknown.length ? "별도 상담 필요" : "고칠 곳을 눌러주세요") : c.wait ? "집 크기를 골라주세요" : c.hi ? range(c.lo, c.hi) : "별도 상담 필요";
  const partial = c.hi > 0 && c.missing.length > 0;

  return (
    <div className={s.wrap}>
      <main className={s.page}>
        <header className={s.top}>
          <p className={s.shop}>도배24 세종점</p>
          <h1>우리 집 고치면 얼마쯤 들까요?</h1>
          <p>집 크기 고르고, 고칠 곳만 눌러보세요.</p>
        </header>



        <section aria-labelledby="h-size">
          <h2 id="h-size">1. 집이 몇 평인가요?</h2>
          <div className={s.seg}>
            {[...Object.keys(SIZES).map(Number), 0].map((n) => (
              <button type="button" key={n} aria-pressed={st.size === n} onClick={() => set({ size: n, home: null })}>{sizeName(n)}</button>
            ))}
          </div>
          <p className={s.small}>공급 평형 기준입니다. 전용 59㎡는 보통 24평형, 84㎡는 33~34평형입니다.</p>
          {info?.ai && (
            <form onSubmit={findHome} className={s.form}>
              <label htmlFor="addr">평수를 모르시면 아파트 이름으로 찾아드려요</label>
              <div className={s.line}>
                <input id="addr" value={addr} maxLength={80} onChange={(e) => setAddr(e.target.value)} placeholder="예: 도담동 도램마을 14단지" autoComplete="off" />
                <button type="submit" disabled={Boolean(busy)}>찾기</button>
              </div>
              <p className={s.small}>동·호수와 연락처는 입력하지 마세요. 하루 3번까지 돼요.</p>
            </form>
          )}
          <div aria-live="polite">
            {homeMsg && <p className={s.say}>{homeMsg}</p>}
            {st.home && (
              <div className={s.home}>
                <p>{st.home.name}{st.home.year ? `, ${st.home.year}년 준공` : ""}. 전용면적을 선택해 주세요.</p>
                <div className={s.seg}>
                  {st.home.areas.map((a) => (
                    <button type="button" key={a} aria-pressed={st.home.area === a} onClick={() => set({ size: areaSize(a), home: { ...st.home, area: a } })}>전용 {a}㎡</button>
                  ))}
                </div>
                <p className={s.small}>
                  AI가 인터넷에서 찾은 거라 틀릴 수도 있어요. 찾은 곳:{" "}
                  {st.home.sources.map((u, i) => <a key={u} href={u} target="_blank" rel="noopener noreferrer nofollow">{i ? " " : ""}{new URL(u).hostname}</a>)}
                </p>
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="h-work">
          <h2 id="h-work">2. 어디를 고치고 싶으세요?</h2>
          <form onSubmit={readWish} className={s.form}>
            <label htmlFor="wish">원하는 공사를 적어주세요. 연락처와 상세 주소는 빼주세요.</label>
            <div className={s.line}>
              <input ref={wishRef} id="wish" value={wish} maxLength={500} onChange={(e) => {setWish(e.target.value);setGuess(null)}} placeholder="화장실 두 개랑 싱크대 바꾸고 싶어요" autoComplete="off" />
              <button type="submit" disabled={Boolean(busy)}>항목 찾기</button>
            </div>
          </form>
          <div aria-live="polite">
            {st.say && <p className={s.say}>{st.say}</p>}
            {guess && (
              <div className={s.home}>
                <p>{guess.text}</p>
                <div className={s.seg}>
                  <button type="button" onClick={() => set(guess.next)}>네, 맞아요</button>
                  <button type="button" onClick={() => { setGuess(null); tell(""); }}>제가 고를게요</button>
                </div>
              </div>
            )}
          </div>
          <div className={s.plan}>
            <p className={s.small}>방을 누르면 집 전체 도배, 거실은 전체 바닥, 주방은 싱크대가 선택됩니다. 욕실은 한 곳씩 눌러 주세요.</p>
            <Plan pick={st.pick} onTap={tap} baths={st.baths} onBath={onBath} />
            <p className={s.small}>욕실 {bathCount(st.pick)}곳 선택 · 아래에서 공사 종류와 수량을 조절하세요.</p>
          </div>
          <div className={s.works}>
            {GROUPS.map((g) => {
              const cur = Object.keys(g.options).find((id) => st.pick[id]);
              return (
                <div key={g.key} className={s.work} role="group" aria-label={g.name}>
                  <b>{g.name}</b>
                  <div className={s.opts}>
                    {Object.entries(g.options).map(([id, n]) => (
                      <button type="button" key={id} aria-pressed={id === cur} onClick={() => set({ pick: toggle(st.pick, id) })}>{n}</button>
                    ))}
                    {g.unit && cur && (
                      <span className={s.qty}>
                        <button type="button" aria-label={`${g.name} 줄이기`} disabled={st.pick[cur] <= 1} onClick={() => set({ pick: choose(st.pick, cur, st.pick[cur] - 1) })}>−</button>
                        <output>{st.pick[cur]}{g.unit}</output>
                        <button type="button" aria-label={`${g.name} 늘리기`} disabled={st.pick[cur] >= 10} onClick={() => set({ pick: choose(st.pick, cur, st.pick[cur] + 1) })}>+</button>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className={s.tools}>
            <button type="button" onClick={undo} disabled={!past.length}>되돌리기</button>
            <button type="button" onClick={() => set({ pick: {}, unknown: [], factors: {}, baths: [] })} disabled={!c.rows.length && !st.unknown.length && !selected.length}>다 지우기</button>
          </div>
        </section>

        <section aria-labelledby="h-conditions">
          <h2 id="h-conditions">3. 집 상태를 알려주세요</h2>
          <p className={s.small}>상담용 정보입니다. 선택해도 기본 금액은 바뀌지 않아요.</p>
          {conditions.map(([key,...opts]) => key==="도배 범위" && !st.pick.silk && !st.pick.hapji ? null :
            <div key={key} className={s.work}><b>{key}</b><div className={s.opts}>
              {opts.map(v=><button type="button" key={v} aria-pressed={st.factors[key]===v}
                onClick={()=>set({factors:{...st.factors,[key]:st.factors[key]===v ? "" : v}})}>{v}</button>)}
            </div></div>)}
        </section>
        <section aria-labelledby="h-sum" className={s.sum}>
          <h2 id="h-sum">{partial ? "4. 확인 가능한 공사비" : "4. 예상 공사비"}</h2>
          {info?.failed && <p className={s.warn}>가격을 못 불러왔어요. <button type="button" className={s.link} onClick={load}>다시 불러오기</button></p>}
          {info && !info.failed && !hasPrices && <p className={s.warn}>공사비는 별도 상담이 필요합니다. 고칠 곳을 골라서 카톡으로 보내주세요.</p>}
          <p className={s.total}>{total}</p>
          {!c.wait && st.size === 0 && c.hi > 0 && <p className={s.warn}>이 평형은 수량으로 계산할 수 있는 공사만 포함했어요.</p>}
          {c.missing.length > 0 && <p className={s.warn}>금액에 포함되지 않은 공사 · {c.missing.join(", ")} (별도 상담)</p>}
          {selected.length>0 && <p className={s.small}>금액 조정 전 · {selected.join(" / ")}</p>}
          {overlap(st.pick) && <p className={s.warn}>{overlap(st.pick)}</p>}
          {st.unknown.map((name,i)=><button key={i} type="button" className={s.link} onClick={()=>set({unknown:st.unknown.filter((_,j)=>i!==j)})}>{name} 상담 항목에서 빼기</button>)}
          <ul>
            {c.rows.map((r) => (
              <li key={r.id}>
                <span>{r.name}</span><span>{r.hi ? range(r.lo, r.hi) : ""}</span>
                {r.hi && <i className={s.bar} aria-hidden="true"><i style={{ left: `${(r.lo / max) * 100}%`, width: `${Math.max(1.5, ((r.hi - r.lo) / max) * 100)}%` }} /></i>}
                {r.low && <small>집마다 가격 차이가 큰 공사예요</small>}
              </li>
            ))}
          </ul>
          <p className={s.small}>
            예상 공사비이며 현장 확인 후 최종 견적이 결정됩니다.
            {info?.prices?.updated && hasPrices ? ` 가격 기준일 ${info.prices.updated.replaceAll("-", ".")}` : ""}
          </p>
        </section>

        <footer className={s.foot}>
          <p>도배24 세종점, 세종 당암길 46-100</p>
          <p>월~토 8:00~18:30, 일요일은 쉬어요. <a href={`tel:${TEL}`}>{TEL}</a></p>
        </footer>
      </main>

      <div className={s.dock}>
        <p className={s.tip}>{overlap(st.pick) && <strong>{overlap(st.pick)}<br/></strong>}선택 내용은 카톡 창에 붙여넣어 보내주세요.</p>
        <div className={s.dockIn}>
          <p aria-live="polite">{partial && <small>일부만 더한 금액</small>}<b>{total}</b></p>
          <a href={KAKAO} target="_blank" rel="noopener noreferrer" onClick={onKakao}>카톡 상담</a>
        </div>
        {copied && <p className={s.copied} role="status">{copied}</p>}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Plan from "./Plan";
import s from "./helper.module.css";
import { GROUPS, SIZES, label, sizeName } from "../lib/helper/catalog";
import { areaSize, calc, choose, cleanPick, overlap, range, summary, toggle } from "../lib/helper/calc";
import { applyParsed, hasNegation, readWords, stripPersonal } from "../lib/helper/text";

const KAKAO = "https://pf.kakao.com/_kbxfxmX/chat";
const TEL = "010-9702-9818";
const START = { size: null, pick: {}, home: null, say: "" };
const SAVE = "helper-choice";

async function post(url, body) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return res.ok ? data : { error: data.error || "failed", why: data.why };
}
const limitText = (why) => (why === "person" ? "오늘 쓸 수 있는 3번을 다 쓰셨어요." : "오늘은 찾는 분이 많아서 여기까지만 돼요.");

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
      if (d) setSt({ ...START, size: [0, 24, 30].includes(d.size) ? d.size : null, pick: cleanPick(d.pick) });
    } catch {}
  }, []);

  const set = (next) => {
    const full = { ...now.current, say: "", ...next };
    setPast((p) => [...p.slice(-29), now.current]);
    setSt(full); setGuess(null); setCopied("");
    try { sessionStorage.setItem(SAVE, JSON.stringify({ size: full.size, pick: full.pick })); } catch {}
  };
  const undo = () => { if (past.length) { setSt(past[past.length - 1]); setPast(past.slice(0, -1)); setGuess(null); } };
  const tell = (say) => setSt((x) => ({ ...x, say }));

  const items = info?.prices?.items || {};
  const hasPrices = Object.keys(items).length > 0;
  const c = calc(items, st.size, st.pick);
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

  async function readWish(e) {
    e.preventDefault();
    const text = stripPersonal(wish), cut = text !== wish.replace(/\s+/g, " ").trim();
    setWish(text); setGuess(null);
    if (!text) return tell("고치고 싶은 곳을 적어주세요.");
    const before = now.current;
    let r = { error: "off" };
    if (info?.ai) {
      setBusy("wish"); tell("읽고 있어요.");
      r = await post("/api/helper/parse", { text, pick: before.pick, size: before.size }).catch(() => ({ error: "failed" }));
      setBusy("");
      if (now.current.pick !== before.pick || now.current.size !== before.size) return tell("그사이에 다른 걸 고르셔서 그대로 뒀어요. 한 번 더 눌러주세요.");
    }
    if (r.result) {
      const next = applyParsed(before, r.result, false);
      return set({ ...next, say: (cut ? "전화번호나 동·호수는 지우고 읽었어요. " : "") + next.say });
    }
    const why = r.error === "limit" ? `${limitText(r.why)} ` : "";
    const w = readWords(text);
    if (hasNegation(text) || (!w.items.length && !w.pyeong)) return tell(`${why}이 말은 제가 잘못 알아들을 것 같아요. 버튼으로 골라주세요.`);
    const next = applyParsed(before, w, /추가|더해|바꿔|바꾸면/.test(text));
    tell(`${why}이렇게 골라드리면 될까요?`);
    setGuess({ next, text: [w.pyeong ? `${w.pyeong}평` : "", ...Object.entries(next.pick).map(([id, q]) => label(id, q))].filter(Boolean).join(", ") });
  }

  const onKakao = () => {
    if (!c.rows.length) return;
    // 카톡 창이 열리는 걸 막지 않게 기다리지 않는다.
    const p = navigator.clipboard?.writeText(summary(items, st.size, st.pick));
    if (p) p.then(() => setCopied("고른 내용을 복사해 뒀어요. 카톡 창에 붙여넣기 하시면 돼요."), () => setCopied("복사가 안 됐어요. 화면을 캡처해서 보내주세요."));
    else setCopied("복사가 안 됐어요. 화면을 캡처해서 보내주세요.");
  };

  const total = !c.rows.length ? "고칠 곳을 눌러주세요" : c.wait ? "집 크기를 골라주세요" : c.hi ? range(c.lo, c.hi) : "아직 계산할 수 없어요";
  const partial = c.hi > 0 && c.missing.length > 0;

  return (
    <div className={s.wrap}>
      <main className={s.page}>
        <header className={s.top}>
          <p className={s.shop}>도배24 세종점</p>
          <h1>우리 집 고치면 얼마쯤 들까요?</h1>
          <p>집 크기 고르고, 고칠 곳만 눌러보세요.</p>
        </header>

        <div className={s.plan}><Plan pick={st.pick} onTap={tap} /></div>

        <section aria-labelledby="h-size">
          <h2 id="h-size">몇 평이세요?</h2>
          <div className={s.seg}>
            {[...Object.keys(SIZES).map(Number), 0].map((n) => (
              <button type="button" key={n} aria-pressed={st.size === n} onClick={() => set({ size: n, home: null })}>{sizeName(n)}</button>
            ))}
          </div>
          <p className={s.small}>전용면적으로는 59㎡가 24평, 84㎡가 30평대예요.</p>
          {info?.ai && (
            <form onSubmit={findHome} className={s.form}>
              <label htmlFor="addr">평수를 모르시면 아파트 이름으로 찾아드려요</label>
              <div className={s.line}>
                <input id="addr" value={addr} maxLength={80} onChange={(e) => setAddr(e.target.value)} placeholder="예: 도담동 도램마을 14단지" autoComplete="off" />
                <button type="submit" disabled={Boolean(busy)}>찾기</button>
              </div>
              <p className={s.small}>동·호수는 안 적으셔도 돼요. 하루 3번까지 돼요.</p>
            </form>
          )}
          <div aria-live="polite">
            {homeMsg && <p className={s.say}>{homeMsg}</p>}
            {st.home && (
              <div className={s.home}>
                <p>{st.home.name}{st.home.year ? `, ${st.home.year}년 준공` : ""}. 댁은 어느 크기세요?</p>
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
          <h2 id="h-work">어디 고치세요?</h2>
          <form onSubmit={readWish} className={s.form}>
            <label htmlFor="wish">말로 적으셔도 돼요</label>
            <div className={s.line}>
              <input id="wish" value={wish} maxLength={500} onChange={(e) => setWish(e.target.value)} placeholder="화장실 두 개랑 싱크대 바꾸고 싶어요" autoComplete="off" />
              <button type="submit" disabled={Boolean(busy)}>골라줘요</button>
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
            <button type="button" onClick={() => set({ pick: {} })} disabled={!c.rows.length}>다 지우기</button>
          </div>
        </section>

        <section aria-labelledby="h-sum" className={s.sum}>
          <h2 id="h-sum">{partial ? "여기까지만 더한 금액" : "대략 이 정도 들어요"}</h2>
          {info?.failed && <p className={s.warn}>가격을 못 불러왔어요. <button type="button" className={s.link} onClick={load}>다시 불러오기</button></p>}
          {info && !info.failed && !hasPrices && <p className={s.warn}>가격표를 아직 채우는 중이에요. 고칠 곳을 골라서 카톡으로 보내주세요.</p>}
          <p className={s.total}>{total}</p>
          {!c.wait && st.size === 0 && c.hi > 0 && <p className={s.warn}>이 크기는 아직 가격을 못 채워서 개수로 세는 공사만 더했어요.</p>}
          {hasPrices && c.missing.length > 0 && <p className={s.warn}>가격을 아직 못 채워서 빠진 공사가 있어요: {c.missing.join(", ")}. 실제로는 더 들어요.</p>}
          {overlap(st.pick) && <p className={s.warn}>{overlap(st.pick)}</p>}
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
            참고용이고 견적은 아니에요. 자재랑 집 상태에 따라 달라져서, 정확한 금액은 집을 봐야 나와요.
            {info?.prices?.updated && hasPrices ? ` 가격은 ${info.prices.updated.replaceAll("-", ".")}에 고쳤어요.` : ""}
          </p>
        </section>

        <footer className={s.foot}>
          <p>도배24 세종점, 세종 당암길 46-100</p>
          <p>월~토 8:00~18:30, 일요일은 쉬어요. <a href={`tel:${TEL}`}>{TEL}</a></p>
        </footer>
      </main>

      <div className={s.dock}>
        <div className={s.dockIn}>
          <p aria-live="polite">{partial && <small>일부만 더한 금액</small>}<b>{total}</b></p>
          <a href={KAKAO} target="_blank" rel="noopener noreferrer" onClick={onKakao}>카톡으로 물어보기</a>
        </div>
        {copied && <p className={s.copied} role="status">{copied}</p>}
      </div>
    </div>
  );
}

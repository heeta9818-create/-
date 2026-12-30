"use client";

import { useEffect, useRef, useState } from "react";
import Plan from "./Plan";
import s from "./helper.module.css";
import { APP_NAME, shop } from "../lib/helper/brand";
import { BASIS, GROUPS, SIZES, label, sizeName } from "../lib/helper/catalog";
import { areaSize, calc, choose, cleanPick, overlap, range, summary, toggle } from "../lib/helper/calc";
import { applyParsed, cleanUnknown, hasNegation, readWords, stripPersonal, tidy } from "../lib/helper/text";

const START = { size: null, pick: {}, unknown: [], home: null, say: "", asked: "" };
const SAVE = "helper-choice";

async function post(url, body) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return res.ok ? data : { error: data.error || "failed", why: data.why };
}
const EXAMPLES = ["24평 도배랑 장판 얼마예요?", "화장실 두 개랑 싱크대 바꾸고 싶어요", "30평대 싹 고치면 얼마쯤 들어요?"];

export default function Helper() {
  const [info, setInfo] = useState(null);
  const [st, setSt] = useState(START);
  const [past, setPast] = useState([]);
  const [wish, setWish] = useState("");
  const [busy, setBusy] = useState(false);
  const [finding, setFinding] = useState("");
  const [canHear, setCanHear] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [edit, setEdit] = useState(false);
  const [copied, setCopied] = useState("");
  const now = useRef(st), ear = useRef(null), answer = useRef(null);
  now.current = st;

  const load = () => {
    setInfo(null);
    fetch("/api/helper/info", { cache: "no-store" }).then((r) => { if (!r.ok) throw 0; return r.json(); }).then(setInfo).catch(() => setInfo({ failed: true }));
  };
  useEffect(() => {
    load();
    setCanHear(Boolean(window.SpeechRecognition || window.webkitSpeechRecognition));
    // 카톡에 다녀와도 고른 게 남아 있게 한다.
    try {
      const d = JSON.parse(sessionStorage.getItem(SAVE));
      if (d) setSt({ ...START, size: [0, 24, 30].includes(d.size) ? d.size : null, pick: cleanPick(d.pick), unknown: cleanUnknown(d.unknown) });
    } catch {}
    return () => ear.current?.abort();
  }, []);

  const save = ({ size, pick, unknown }) => { try { sessionStorage.setItem(SAVE, JSON.stringify({ size, pick, unknown })); } catch {} };
  const set = (next) => {
    const full = { ...now.current, say: "", ...next };
    const prev = now.current;
    setPast((p) => [...p.slice(-29), prev]);
    now.current = full;
    setSt(full); setCopied("");
    save(full);
  };
  const undo = () => {
    if (!past.length) return;
    const prev = past[past.length - 1];
    now.current = prev; setSt(prev); setPast(past.slice(0, -1)); setCopied(""); save(prev);
  };
  const tell = (say) => setSt((x) => ({ ...x, say }));

  const items = info?.prices?.items || {};
  const hasPrices = Object.keys(items).length > 0;
  const c = calc(items, st.size, st.pick, st.unknown);
  const max = Math.max(1, ...c.rows.map((r) => r.hi || 0));

  const tap = (key) => {
    const g = GROUPS.find((x) => x.key === key);
    const on = Object.keys(g.options).find((id) => st.pick[id]);
    set({ pick: toggle(st.pick, on || Object.keys(g.options)[0]) });
  };

  // 아파트 이름을 말했는데 평수를 모르면 뒤에서 찾아본다. 금액은 그동안 두 크기로 보여준다.
  async function findHome(text) {
    setFinding(`${text} 크기를 찾아보고 있어요. 조금 걸려요.`);
    const r = await post("/api/helper/home", { text }).catch(() => ({ error: "failed" }));
    if (now.current.size !== null) return setFinding("");
    if (r.error || !r.result) return setFinding("아파트 크기는 못 찾았어요. 댁이 몇 평인지 눌러주세요.");
    setFinding("");
    const h = r.result, one = h.areas.length === 1 ? h.areas[0] : 0;
    set({ say: now.current.say, home: { ...h, area: one }, ...(one ? { size: areaSize(one) } : {}) });
  }

  async function ask(raw) {
    const text = stripPersonal(raw), cut = text !== tidy(raw);
    if (!text) return tell("고치고 싶은 곳을 말해주세요.");
    if (busy) return;
    setWish(text); setBusy(true); setFinding(""); tell("");
    const before = now.current;
    let r = {};
    if (info?.ai) r = await post("/api/helper/parse", { text, pick: before.pick, size: before.size, unknown: before.unknown }).catch(() => ({}));
    setBusy(false);
    if (now.current.pick !== before.pick || now.current.size !== before.size || now.current.unknown !== before.unknown) return tell("그사이에 다른 걸 고르셔서 그대로 뒀어요. 한 번 더 말해주세요.");
    const got = r.result || readWords(text);
    const adding = /추가|더해|바꿔\s*줘|바꾸면/.test(text);
    if (!r.result && (hasNegation(text) || (!got.items.length && !got.pyeong && !got.unknown.length))) {
      setEdit(true);
      return tell("잘 못 알아들었어요. 도배, 욕실처럼 고칠 곳을 말해주시거나 아래에서 눌러주세요.");
    }
    // 평수만 말하면 아까 고른 공사는 그대로 둔다.
    const next = applyParsed(before, got, r.result ? !got.items.length && !got.unknown.length && !hasNegation(text) : !got.items.length || adding);
    if (!Object.keys(next.pick).length && !next.unknown.length) next.say ||= "어디를 고치고 싶으신지도 말해주세요.";
    set({ ...next, asked: text, say: (cut ? "전화번호나 동·호수는 지우고 들었어요. " : "") + next.say });
    setWish("");
    setTimeout(() => answer.current?.focus(), 0);
    if (got.apt && !got.pyeong) { if (next.size !== null) set({ ...now.current, size: null }); findHome(got.apt); }
  }

  function listen() {
    if (hearing) return ear.current?.stop();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition, e = new SR();
    ear.current = e; e.lang = "ko-KR"; e.interimResults = false;
    e.onresult = (ev) => { const t = ev.results[0][0].transcript; setWish(t); ask(t); };
    e.onerror = (ev) => { if (ev.error !== "aborted") tell(ev.error === "not-allowed" ? "마이크가 막혀 있어요. 글로 적어주세요." : "잘 안 들렸어요. 한 번 더 눌러주시거나 글로 적어주세요."); };
    e.onend = () => setHearing(false);
    try { e.start(); setHearing(true); tell(""); } catch { setHearing(false); }
  }

  const onKakao = () => {
    if (!any) return;
    // 카톡 창이 열리는 걸 막지 않게 기다리지 않는다.
    const p = navigator.clipboard?.writeText(summary(items, st.size, st.pick, st.unknown));
    if (p) p.then(() => setCopied("고른 내용을 복사해 뒀어요. 카톡 창에 붙여넣기 하시면 돼요."), () => setCopied("복사가 안 됐어요. 화면을 캡처해서 보내주세요."));
    else setCopied("복사가 안 됐어요. 화면을 캡처해서 보내주세요.");
  };

  const priced = c.rows.length > 0, any = priced || st.unknown.length > 0;
  const partial = c.hi > 0 && c.missing.length > 0;
  const short = !any ? "" : !priced ? "따로 여쭤봐 주세요" : c.wait ? "댁이 몇 평인지 눌러주세요" : c.hi ? range(c.lo, c.hi) : "아직 계산할 수 없어요";

  return (
    <div className={s.wrap}>
      <main className={s.page}>
        <header className={s.top}>
          <p className={s.shop}>{APP_NAME}</p>
          <h1>우리 집 고치면 얼마쯤 들까요?</h1>
        </header>

        <form className={s.ask} onSubmit={(e) => { e.preventDefault(); ask(wish); }}>
          <label htmlFor="wish">평수랑 고칠 곳을 말해주세요. 회원가입은 없어요.</label>
          <textarea
            id="wish" rows={2} maxLength={500} value={wish} aria-describedby="wish-note" placeholder={any ? "예: 욕실은 빼줘" : "예: 24평 도배랑 화장실 고치면 얼마예요?"}
            onChange={(e) => setWish(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(wish); } }}
          />
          <div className={s.askBtns}>
            {canHear && <button type="button" className={s.mic} aria-pressed={hearing} disabled={busy} onClick={listen}>{hearing ? "듣고 있어요" : "말로 하기"}</button>}
            <button type="submit" className={s.go} disabled={busy || !info}>{busy ? "계산하고 있어요" : "얼마예요?"}</button>
          </div>
          <p id="wish-note" className={s.small}>동·호수랑 전화번호는 빼고 말해주세요.</p>
        </form>

        {!any && !st.say && (
          <ul className={s.ex} aria-label="이렇게 물어보세요">
            {EXAMPLES.map((x) => <li key={x}><button type="button" disabled={busy || !info} onClick={() => ask(x)}>{x}</button></li>)}
          </ul>
        )}

        <section ref={answer} tabIndex={-1} aria-label="계산 결과" aria-live="polite" className={s.sum}>
          {info?.failed && <p className={s.warn}>가격을 못 불러왔어요. <button type="button" className={s.link} onClick={load}>다시 불러오기</button></p>}
          {info && !info.failed && !hasPrices && <p className={s.warn}>가격표를 아직 채우는 중이에요. 고칠 곳을 골라서 카톡으로 보내주세요.</p>}
          {any && st.asked && <p className={s.asked}>{st.asked}</p>}
          {priced && hasPrices && (c.wait ? (
            <>
              <h2>집 크기에 따라 이 정도예요</h2>
              <div className={s.two}>
                {[24, 30].map((n) => {
                  const x = calc(items, n, st.pick, st.unknown);
                  return (
                    <button type="button" key={n} onClick={() => set({ size: n, home: null, say: st.say })}>
                      <span>{n === 24 ? "24평이면" : "30평대면"}</span><b>{x.hi ? range(x.lo, x.hi) : "아직 가격이 없어요"}</b>
                      {x.hi > 0 && x.missing.length > 0 && <small>빠진 공사: {x.missing.join(", ")}</small>}
                    </button>
                  );
                })}
              </div>
              <p className={s.small}>보통 말하는 평수로 눌러주세요. 전용 59㎡가 24평, 84㎡가 30평대예요.</p>
            </>
          ) : (
            <>
              <h2>{st.size ? `${sizeName(st.size)}, ` : ""}{partial ? "여기까지만 더하면" : "대략 이 정도 들어요"}</h2>
              <p className={s.total}>{short}</p>
            </>
          ))}
          {st.say && <p className={s.say}>{st.say}</p>}
          {finding && <p className={s.say}>{finding}</p>}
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
          {any && !c.wait && st.size === 0 && c.hi > 0 && <p className={s.warn}>이 크기는 아직 가격을 못 채워서 개수로 세는 공사만 더했어요.</p>}
          {hasPrices && !c.wait && priced && c.missing.length > 0 && <p className={s.warn}>아직 가격이 없어서 빠진 공사가 있어요: {c.missing.join(", ")}. 실제로는 더 들어요.</p>}
          {overlap(st.pick) && <p className={s.warn}>{overlap(st.pick)}</p>}
          {any && (
            <>
              <ul className={s.rows}>
                {c.rows.map((r) => (
                  <li key={r.id}>
                    <span>{r.name}</span>
                    <span>{r.hi ? range(r.lo, r.hi) : ""}<button type="button" className={s.drop} aria-label={`${r.name} 빼기`} onClick={() => set({ pick: choose(st.pick, r.id, 0) })}>빼기</button></span>
                    {r.hi && <i className={s.bar} aria-hidden="true"><i style={{ left: `${(r.lo / max) * 100}%`, width: `${Math.max(1.5, ((r.hi - r.lo) / max) * 100)}%` }} /></i>}
                    {BASIS[r.id] && r.hi > 0 && <small>{BASIS[r.id]}</small>}
                    {r.web && <small>인터넷에 나온 시세예요{r.low ? ". 집마다 차이가 커요" : ""}</small>}
                    {r.low && !r.web && <small>집마다 가격 차이가 큰 공사예요</small>}
                  </li>
                ))}
                {st.unknown.map((x) => (
                  <li key={x}><span>{x}</span><span>따로 문의<button type="button" className={s.drop} aria-label={`${x} 빼기`} onClick={() => set({ unknown: st.unknown.filter((y) => y !== x) })}>빼기</button></span></li>
                ))}
              </ul>
              <p className={s.small}>
                참고용 금액이에요. 벽 상태, 짐, 자재에 따라 달라져서 정확한 견적은 집을 보고 드려요.
                {info?.prices?.updated && hasPrices ? ` 가격은 ${info.prices.updated.replaceAll("-", ".")}에 고쳤어요.` : ""}
              </p>
            </>
          )}
        </section>

        <details className={s.more} open={edit} onToggle={(e) => setEdit(e.currentTarget.open)}>
          <summary>{any ? "직접 눌러서 고치기" : "말 대신 눌러서 고르기"}</summary>
          <div className={s.plan}><Plan pick={st.pick} onTap={tap} /></div>
          <h2 className={s.sub}>집 크기</h2>
          <div className={s.seg}>
            {[...Object.keys(SIZES).map(Number), 0].map((n) => (
              <button type="button" key={n} aria-pressed={st.size === n} onClick={() => set({ size: n, home: null })}>{sizeName(n)}</button>
            ))}
          </div>
          <h2 className={s.sub}>고칠 곳</h2>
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
        </details>
        {(any || past.length > 0) && (
          <div className={s.tools}>
            <button type="button" onClick={undo} disabled={!past.length}>되돌리기</button>
            <button type="button" onClick={() => { set({ ...START }); setFinding(""); }} disabled={!any && st.size === null}>처음부터</button>
          </div>
        )}

        {shop && <footer className={s.foot}>
          <p>상담은 {shop.name}에서 받아요. {shop.address}</p>
          <p>{shop.hours}</p>
          <p><a className={s.tel} href={`tel:${shop.tel}`}>{shop.tel}</a></p>
        </footer>}
      </main>

      {any && (
        <div className={s.dock}>
          <div className={s.dockIn}>
            <p>{partial && <small>일부만 더한 금액</small>}<b>{short}</b></p>
            {shop && <div className={s.call}>
              <a href={shop.kakao} target="_blank" rel="noopener noreferrer" onClick={onKakao}>카카오톡으로 상담하기</a>
              <a href={`tel:${shop.tel}`} aria-label={`전화하기 ${shop.tel}`}>전화</a>
            </div>}
          </div>
          {copied && <p className={s.copied} role="status">{copied}</p>}
        </div>
      )}
    </div>
  );
}

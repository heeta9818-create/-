"use client";

import { useRef, useState } from "react";
import s from "./helper.module.css";
import { FLOORS, LONG, WALLS } from "../lib/helper/looks";
import { post, savePicture } from "../lib/helper/host";

const LIMIT = {
  person: "오늘은 세 장을 다 쓰셨어요. 내일 다시 해주세요.",
  ip: "오늘 쓸 수 있는 장수를 다 썼어요. 내일 다시 해주세요.",
  total: "오늘은 미리보기가 마감됐어요. 내일 다시 해주세요.",
  month: "이번 달 미리보기가 마감됐어요. 다음 달에 다시 열려요.",
};

const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

// 크기를 줄여 새로 그린다. 이때 사진에 붙은 찍은 곳 정보도 떨어진다.
async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  const wide = img.width >= img.height, ratio = Math.max(0.5, Math.min(img.width, img.height) / Math.max(img.width, img.height));
  const short = Math.round((LONG * ratio) / 16) * 16;
  const w = wide ? LONG : short, h = wide ? short : LONG, c = canvas(w, h);
  const k = Math.max(w / img.width, h / img.height);
  c.getContext("2d").drawImage(img, (w - img.width * k) / 2, (h - img.height * k) / 2, img.width * k, img.height * k);
  return { url: c.toDataURL("image/jpeg", 0.85), w, h };
}

// 저장해서 돌려봐도 실제 사진으로 오해하지 않게 글씨를 넣는다.
async function mark(url, w, h) {
  const img = new Image();
  img.src = url; await img.decode();
  const c = canvas(w, h), x = c.getContext("2d"), t = "AI로 만든 참고용 그림";
  x.drawImage(img, 0, 0, w, h);
  x.font = "44px sans-serif"; x.textBaseline = "middle";
  x.fillStyle = "rgba(0,0,0,.6)"; x.fillRect(0, h - 68, x.measureText(t).width + 36, 68);
  x.fillStyle = "#fff"; x.fillText(t, 18, h - 33);
  return c.toDataURL("image/jpeg", 0.88);
}

export default function Preview({ on, onPrice }) {
  const [photo, setPhoto] = useState(null);
  const [wall, setWall] = useState("");
  const [floor, setFloor] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [before, setBefore] = useState(false);
  const [say, setSay] = useState("");
  const file = useRef(null);

  async function take(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setSay("");
    try { setPhoto(await shrink(f)); setDone(null); } catch { setSay("이 사진은 열 수가 없어요. 다른 사진으로 해주세요."); }
  }

  async function draw() {
    if (!wall && !floor) return setSay("벽지나 바닥 색을 골라주세요.");
    if (!agree) return setSay("사진을 보내도 되는지 아래에 표시해 주세요.");
    setBusy(true); setSay("");
    try {
      const r = await post("preview", { photo: photo.url, w: photo.w, h: photo.h, wall, floor, agree });
      if (r.picture) { setDone({ url: await mark(r.picture, photo.w, photo.h), wall, floor }); setBefore(false); }
      else setSay(r.error === "limit" ? LIMIT[r.why] || LIMIT.total : r.error === "photo" ? "이 사진으로는 못 바꿨어요. 벽이랑 바닥이 잘 보이는 사진으로 해주세요." : "지금은 그림을 못 만들었어요. 조금 있다가 다시 해주세요.");
    } catch { setSay("인터넷이 끊겼어요. 다시 눌러주세요."); }
    setBusy(false);
  }

  const colors = (title, list, now, pick) => (
    <fieldset className={s.colors} disabled={busy}>
      <legend>{title}</legend>
      {[["", ["그대로"]], ...Object.entries(list)].map(([id, [name, color]]) => (
        <button type="button" key={id} aria-pressed={now === id} onClick={() => { pick(id); setSay(""); }}>
          {color && <i style={{ background: color }} aria-hidden="true" />}{name}
        </button>
      ))}
    </fieldset>
  );

  if (!on) return <main className={s.page}><p className={s.say}>우리 집 사진으로 벽지랑 바닥을 바꿔보는 곳이에요. 아직 준비하고 있어요.</p></main>;
  return (
    <main className={s.page}>
      <input ref={file} type="file" accept="image/*" hidden onChange={take} aria-label="방 사진" />
      {photo ? (
        <>
          <img className={s.photo} src={done && !before ? done.url : photo.url} width={photo.w} height={photo.h} alt={done && !before ? "벽지와 바닥을 바꾼 그림" : "고른 방 사진"} />
          <div className={s.tools}>
            {done && <button type="button" aria-pressed={before} onClick={() => setBefore(!before)}>{before ? "바꾼 그림 보기" : "원래 사진 보기"}</button>}
            <button type="button" disabled={busy} onClick={() => file.current.click()}>다른 사진</button>
            {done && <button type="button" onClick={() => savePicture(done.url).then(() => setSay("그림을 저장했어요."), () => setSay("저장이 안 됐어요. 화면을 캡처해 주세요."))}>저장</button>}
          </div>
          {done && (
            <button type="button" className={s.big} onClick={() => onPrice({ ...(done.wall && { silk: 1 }), ...(done.floor && { jang: 1 }) })}>이렇게 하면 얼마예요?</button>
          )}
          {done && <p className={s.small}>실제 벽지랑 색이 다를 수 있어요. 매장에서 직접 보고 고르세요.</p>}
          {colors("벽지", WALLS, wall, setWall)}
          {colors("바닥", FLOORS, floor, setFloor)}
          <label className={s.agree}><input type="checkbox" checked={agree} disabled={busy} onChange={(e) => { setAgree(e.target.checked); setSay(""); }} />
            <span>그림을 만들려고 사진을 미국 AI 회사(OpenAI)에 보내는 데 동의해요. 우리는 사진을 저장하지 않지만 그 회사에는 한동안 남을 수 있어요.</span></label>
          <button type="button" className={`${s.big} ${s.go}`} disabled={busy} onClick={draw}>{busy ? "그리고 있어요. 조금 걸려요" : done ? "다시 바꿔보기" : "바꿔보기"}</button>
        </>
      ) : (
        <>
          <p className={s.say}>방 사진을 고르면 벽지랑 바닥 색을 바꿔서 보여드려요.</p>
          <button type="button" className={`${s.big} ${s.go}`} onClick={() => file.current.click()}>방 사진 고르기</button>
          <p className={s.small}>벽이랑 바닥이 넓게 나온 사진이 좋아요. 사람 얼굴이나 우편물은 안 나오게 찍어주세요.</p>
        </>
      )}
      <p className={s.warn} role="status">{say}</p>
    </main>
  );
}

// 아파트 평면도. 고른 공사가 그림에 채워진다. 같은 선택을 아래 버튼으로도 할 수 있어서 읽어주기에서는 뺀다.
const ROOMS = [
  { x: 10, y: 10, w: 100, h: 95, name: "방" },
  { x: 270, y: 10, w: 80, h: 95, name: "방" },
  { x: 250, y: 105, w: 100, h: 135, name: "안방", ty: 200 },
  { x: 10, y: 105, w: 80, h: 135, name: "방" },
];
const BATHS = [{ x: 110, y: 10, w: 55, h: 58 }, { x: 305, y: 105, w: 45, h: 55 }];
const DOORS = ["M96 105v-20a20 20 0 0 0-20 20", "M270 88h20a20 20 0 0 0-20-20", "M250 150h20a20 20 0 0 0-20-20", "M90 150h-20a20 20 0 0 1 20-20"];
const WINDOWS = ["M30 10h55", "M285 10h48", "M112 240h116", "M270 240h62", "M25 240h48"];

export default function Plan({ pick, onTap, baths, onBath }) {
  const floor = pick.maru ? "url(#maru)" : pick.jang ? "url(#jang)" : "#fff";
  const tile = pick.full ? "url(#tileFull)" : pick.over ? "url(#tile)" : "#fff";
  const paper = pick.silk || pick.hapji;
  const door = pick.film || pick.leaf || pick.set;
  const area = (key) => ({ onClick: () => onTap(key), style: { cursor: "pointer" } });
  return (
    <svg viewBox="0 0 360 250" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="maru" width="36" height="14" patternUnits="userSpaceOnUse">
          <rect width="36" height="14" fill="#d6a96f" /><rect y="7" width="36" height="7" fill="#cc9c60" />
          <path d="M0 0h36M0 7h36M12 0v7M28 7v7" stroke="#b08046" strokeWidth=".7" />
        </pattern>
        <pattern id="jang" width="30" height="30" patternUnits="userSpaceOnUse">
          <rect width="30" height="30" fill="#ead9b4" /><path d="M0 8h30M0 19h30" stroke="#dcc697" strokeWidth="1.4" />
        </pattern>
        <pattern id="tile" width="9" height="9" patternUnits="userSpaceOnUse">
          <rect width="9" height="9" fill="#dbe7ea" /><path d="M0 0h9M0 0v9" stroke="#a9c0c6" />
        </pattern>
        <pattern id="tileFull" width="14" height="14" patternUnits="userSpaceOnUse">
          <rect width="14" height="14" fill="#9db7bd" /><path d="M0 0h14M0 0v14" stroke="#e8f0f1" strokeWidth="1.4" />
        </pattern>
      </defs>
      <g {...area("floor")}>
        <rect x="90" y="105" width="160" height="135" fill={floor} />
        <text x="170" y="185">거실</text>
      </g>
      <g {...area("sink")}>
        <rect x="165" y="10" width="105" height="95" fill={floor} />
        <path d="M167 12h101v44h-19V31h-82z" fill={pick.sink ? "#ff8a33" : "#f1f1ee"} stroke="#5a4330" strokeWidth="1" />
        <rect x="185" y="15" width="22" height="11" rx="3" fill="#fff" stroke="#5a4330" strokeWidth=".8" />
        <circle cx="258" cy="40" r="5" fill="#fff" stroke="#5a4330" strokeWidth=".8" />
        <text x="210" y="75">주방</text>
      </g>
      {ROOMS.map((r, i) => (
        <g key={i} {...area("paper")}>
          <rect x={r.x} y={r.y} width={r.w} height={r.h} fill={floor} />
          <text x={r.x + r.w / 2} y={r.ty || r.y + r.h / 2 + 5}>{r.name}</text>
        </g>
      ))}
      <g {...area("mid")}>
        <rect x="110" y="68" width="55" height="37" fill="#e9ebe6" />
        <text x="135" y="91">현관</text>
      </g>
      {BATHS.map((b, i) => (
        <g key={i} data-bath={i} onClick={() => onBath(i)} style={{cursor:"pointer"}}>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} fill={baths.includes(i) ? tile : "#fff"} />
          <text x={b.x + b.w / 2} y={b.y + b.h / 2 + 5}>욕실{i+1}</text>
        </g>
      ))}
      {paper && (
        <g fill="none" stroke={pick.silk ? "#ff6a00" : "#f2b27c"} strokeWidth="4" pointerEvents="none">
          {ROOMS.map((r, i) => <rect key={i} x={r.x + 4} y={r.y + 4} width={r.w - 8} height={r.h - 8} />)}
          <path d="M94 109v127h152V109M169 60v41" />
        </g>
      )}
      {(pick.mold || pick.ceil) && <rect x="104" y="119" width="132" height="107" fill="none" stroke="#5a4330" strokeDasharray="5 4" strokeWidth={pick.ceil ? 3 : 1.3} pointerEvents="none" />}
      <g fill="none" stroke="#3a2d22" strokeWidth="4" strokeDasharray={pick.demo ? "9 5" : undefined} pointerEvents="none">
        <rect x="10" y="10" width="340" height="230" />
        <path d="M110 10v95H10M110 68h55V10M165 68v37h-55M270 10v95h80M250 240V105h20M90 105v135M305 105v55h45" />
      </g>
      <g {...area("door")}>
        {DOORS.map((d) => <path key={d} d={d} fill={door ? "#ff8a33" : "#fff"} stroke="#5a4330" strokeWidth="1.2" />)}
      </g>
      <g {...area("window")}>
        {WINDOWS.map((d) => <g key={d}><path d={d} stroke={pick.window ? "#1f6f86" : "#fff"} strokeWidth={pick.window ? 9 : 6} /><path d={d} stroke={pick.window ? "#bfe3ec" : "#3a2d22"} strokeWidth={pick.window ? 3 : 1} /></g>)}
      </g>
      {pick.mid && <path d="M165 72v30" stroke="#1f6f86" strokeWidth="6" strokeDasharray="9 2" pointerEvents="none" />}
      {pick.light && <g fill="#ffd34d" stroke="#5a4330" pointerEvents="none">{[[170, 150], [60, 35], [310, 35], [300, 222], [50, 150], [225, 92]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5.5" />)}</g>}
      {pick.elec && <g fill="#fff" stroke="#3a2d22" pointerEvents="none">{[[96, 215], [236, 215], [20, 90], [332, 90], [80, 222], [256, 222]].map(([x, y]) => <g key={x}><rect x={x - 4} y={y - 4} width="8" height="8" rx="2" /><path d={`M${x - 1.3} ${y - 1.5}v3M${x + 1.3} ${y - 1.5}v3`} /></g>)}</g>}
    </svg>
  );
}

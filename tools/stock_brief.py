#!/usr/bin/env python3
"""미국주식 종가·수익률·단타 신호 연습을 한 번에 뽑는다. 읽기만 하고 주문은 하지 않는다.

    python3 tools/stock_brief.py MU=1476081 NEE=111404 BAC      # 종목=원화 평균 매입가(없어도 됨)

.claude/skills 의 trader-entry, trader-exit, trader-timemachine 을 그대로 쓴다.
"""
import datetime
import json
import re
import subprocess
import sys
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from zoneinfo import ZoneInfo

SKILLS = Path(__file__).resolve().parent.parent / ".claude" / "skills"
NY = ZoneInfo("America/New_York")
UA = {"User-Agent": "Mozilla/5.0"}


def daily(symbol):
    """(마지막 거래일, 종가, 전일 종가). 바로 전 거래일 종가가 비어 있으면 전일은 None"""
    err = None
    for host in ("query1", "query2"):
        url = f"https://{host}.finance.yahoo.com/v8/finance/chart/{symbol}?range=10d&interval=1d"
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
                res = json.load(r)["chart"]["result"][0]
            closes = res["indicators"]["quote"][0]["close"]
            last = max(i for i, c in enumerate(closes) if c is not None)
            day = datetime.datetime.fromtimestamp(res["timestamp"][last], NY).date()
            # 빈 날을 건너뛰면 이틀 전과 비교하게 되므로 바로 앞 칸만 본다
            return day, closes[last], closes[last - 1] if last else None
        except Exception as e:  # 다음 주소로 한 번 더
            err = e
    raise RuntimeError(f"야후 접속 실패: {err}")


def tool(cwd, name, script, *args):
    p = subprocess.run([sys.executable, "-B", str(SKILLS / name / script), *args],
                       cwd=cwd, capture_output=True, text=True, timeout=120)
    return p.returncode, p.stdout + p.stderr


def signal(symbol):
    with tempfile.TemporaryDirectory() as d:
        _, out = tool(d, "trader-entry", "entry.py", "check", symbol, "--write")
        f = Path(d, "trader", "entry.json")
        if not f.exists():
            return "확인못함: " + (out.strip().splitlines() or ["이유 모름"])[-1][:150]
        e = json.loads(f.read_text())
        if e["status"] == "expired":
            return "신호 없음"
        if e["status"] != "triggered":
            return f"신호 없음 ({e['status']}: {e.get('reason') or ''})"
        head = f"신호 {e['time']} (뉴욕) {e['price']}달러"
        rc, out = tool(d, "trader-exit", "exit.py", "plan", "--stop", "or-mid", "--target", "1R", "--write")
        if rc:
            return f"{head} | 계획 못 세움: {out.strip().splitlines()[-1][:150]}"
        # 조기 마감일에는 trader-exit 가 정리 시각을 앞당겨 적는다
        until = json.loads(Path(d, "trader", "plan.json").read_text()).get("flat_by", "15:55")
        rc, out = tool(d, "trader-timemachine", "timemachine.py", "run", "--until", until)
        t = re.search(r"target first\s+([\d.]+) %", out)
        s = re.search(r"stop first\s+([\d.]+) %", out)
        h = re.search(r"fired (\d+) times?: (\d+) target, (\d+) stop", out)
        if rc or not (t and s):
            return f"{head} | 시뮬레이션 못 함: {(out.strip().splitlines() or ['이유 모름'])[-1][:150]}"
        past = f" | 과거 신호 {h[1]}번 중 목표 {h[2]}, 손절 {h[3]}" if h else ""
        return f"{head} | 1만 번: 목표 먼저 {t[1]}%, 손절 먼저 {s[1]}%{past}"


def one(item, fx, today):
    symbol, _, avg = item.partition("=")
    try:
        day, close, prev = daily(symbol)
    except Exception as e:
        return f"{symbol} | 확인못함 ({str(e)[:120]})"
    change = f"{(close / prev - 1) * 100:+.2f}%" if prev else "확인못함"
    line = f"{symbol} | {day} 종가 {close:.2f}달러 | 전일 {change}"
    if avg:
        line += f" | 내 수익 {(close * fx / float(avg) - 1) * 100:+.0f}%" if fx else " | 내 수익 확인못함"
    if day != today:
        return line + " | 오늘 장 자료 없음(휴장이거나 아직 안 열림)"
    try:
        return line + " | " + signal(symbol)
    except Exception as e:
        return line + f" | 신호 확인못함 ({str(e)[:120]})"


def main(items):
    if not items:
        sys.exit(__doc__)
    now = datetime.datetime.now(NY)
    try:
        fx = daily("KRW=X")[1]
        print(f"뉴욕 {now:%Y-%m-%d %H:%M} | 환율 {fx:,.1f}원 (야후)")
    except Exception as e:
        fx = None
        print(f"뉴욕 {now:%Y-%m-%d %H:%M} | 환율 확인못함 ({str(e)[:120]})")
    with ThreadPoolExecutor(4) as pool:
        for line in pool.map(lambda i: one(i, fx, now.date()), items):
            print(line)


if __name__ == "__main__":
    main(sys.argv[1:])

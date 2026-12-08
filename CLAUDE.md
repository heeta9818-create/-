# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트

도배 견적 계산기 (`dobae-app`). 방 치수나 메모를 넣으면 벽지 롤 수·금액을 계산하고, 견적서를 PDF·사진·링크로 고객에게 보낸다. 주 사용자는 현장 사장님이고 화면 문구·코드 주석·README는 모두 한국어다.

## 명령어

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # 배포 전 반드시 통과 확인 (Vercel 배포 기준)
```

린트·테스트·타입체크 설정은 없다. 변경 확인은 `npm run build` 통과 + 브라우저에서 직접 확인이다.

## 기술 제약 (일부러 최소화)

- Next.js 15 App Router + React 19, **일반 JavaScript + 일반 CSS** (`app/globals.css`)
- Tailwind, TypeScript, DB, 로그인, 서버 API **없음**. 빌드 실패 구멍을 줄이려는 의도이므로 새 의존성·도구를 함부로 추가하지 않는다
- 외부 의존성은 `html2canvas` 하나뿐이며, PDF·사진 버튼을 누를 때만 동적으로 불러온다 (첫 로딩에 싣지 않기)
- Vercel 배포 시 환경 변수 없음, 설정 기본값

## 구조 (여러 파일을 봐야 보이는 부분)

모든 페이지는 클라이언트 컴포넌트이고, 데이터는 **브라우저 안에만** 있다.

- `app/page.js` — 메인 화면(입력·방 카드·측정기·메모 붙여넣기·저장 목록). 상태 전체를 들고 있고 `lib/store`로 localStorage에 저장
- `app/components/QuoteSheet.js` — 견적서 + 공유 버튼들(PDF·사진·문자·링크·복사). 실제 견적서 모양은 `QuoteDoc.js`
- `app/q/page.js` — 링크로 받은 고객이 보는 견적서. 주소 `#` 뒤 토큰을 풀어 `QuoteDoc`로 그린다
- `app/pricing/page.js` — 무료/프로 요금제 페이지 (`lib/plan`, `lib/compare`)

`app/lib/`:
- `store.js` — 데이터 모양의 기준. localStorage 키 `dobae.v2`. `load()`가 저장본을 기본값과 합치므로 **새 필드는 `emptyRoom`/`blankQuote`/`defaultData`에 기본값을 넣어야** 옛 저장본이 안 깨진다. 첫 방 id `room-1` 고정은 SSR/하이드레이션 불일치 방지용
- `calc.js` — 계산의 유일한 출처. `summarize(quote)`를 메인 화면과 `/q` 둘 다 쓴다
- `parse.js` — 메모 텍스트 → 방 목록 (`parseMemo`)
- `link.js` — 견적을 URL `#` 토큰으로 압축(`CompressionStream` + base64url). `pack`/`unpack`은 **이름표 없이 순서로만** 담으므로, 필드 순서를 바꾸거나 중간에 끼우면 이미 보낸 링크가 깨진다. 새 값은 끝에 붙인다
- `sheetfile.js` — `html2canvas`로 견적서를 찍어 JPEG 한 장짜리 A4 PDF를 직접 만든다 (PDF 라이브러리 없음, 한글 글꼴 문제 회피)
- `meter.js` — Web Bluetooth 레이저 측정기. 브랜드를 정하지 않고 신호를 여러 방식으로 디코딩해 5cm~200m 범위 값을 찾는다. 찾은 방식은 기기 이름으로 localStorage(`dobae.meter`)에 기억. `SERVICES`에 없는 BLE 규격은 브라우저가 막는다. **실제 기기로 검증된 적 없음**
- `plan.js` — 가격, 무료 저장 한도(`FREE_SAVE_LIMIT`), 무료판 문구. 결제는 없고 요금제 상태도 브라우저에만 있다

## 계산 규칙 (`calc.js`)

방 모드가 두 가지다 (`room.mode`):
- `"size"` — 가로·세로·천장고. 벽 = 둘레를 벽지 폭으로 나눈 폭수, 폭 길이 = 천장고 + 재단 여유 10cm. 천장은 `cw`/`cd`(비면 방 가로·세로)로 따로 계산. `walls`/`ceiling` 으로 켜고 끔
- `"strips"` — `250x2` = 250cm 폭 2장. 적힌 길이를 이미 자를 길이로 보므로 여유를 **더하지 않는다**. 바닥 면적이 없어 견적서에서 면적 칸이 빠진다

롤 수는 방마다 올림하지 않는다. 소수로 모아 **벽지 종류별로 한 번만** 올림하고, `loss`가 켜지면 ×1.1 후 올림. 부가세는 `vat`일 때 10%. (README의 계산식 설명은 단순화된 버전이다)

벽지 규격: 실크 106cm × 15.6m, 합지 93cm × 17.5m.

## 메모 파싱 규칙 (`parse.js`)

- 단위 추정: 100 넘으면 cm, 1000 넘으면 mm. 천장고 생략 시 2.4
- 숫자 5개면 뒤 두 개가 천장 가로·세로
- `AxB`를 폭 표기로 읽는 조건: A가 소수점 없는 100 이상, B가 60 이하 정수 (또는 `폭`·`장`·`개`가 붙음). 아니면 치수. 한 메모 안에서 섞여도 줄마다 판단
- `천`/`천장` 줄임말: `천제외`·`무천`·`벽만` → 벽만, `천만`·`천장만` → 천장만, `합지` → 합지벽지

## 지켜야 할 것

- 고객 견적을 서버로 보내지 않는다는 것이 설계 원칙이다 (링크도 `#` 뒤에 담는 이유)
- `compare.js`의 다른 업체 정보는 **직접 확인한 사실만** 적는다 (부당 비교광고 위험). `verify` 칸이 비면 화면에 안 나온다
- 브라우저 기능(Web Bluetooth, Contact Picker, `navigator.share`, clipboard)은 지원 여부를 확인하고 안 되면 버튼을 숨기거나 대체 경로로 넘어간다. 아이폰은 Web Bluetooth·연락처 선택 미지원
- 문자는 앱이 대신 보낼 수 없다. `sms:` 링크로 내용이 채워진 문자 앱을 여는 것까지만 가능

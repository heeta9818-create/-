# 세종 손님용 수리비 앱 켜는 법

- 손님 화면: `/helper`
- 가격표 고치는 화면: `/helper/admin`

## 가게 컴퓨터에서 켜보기

1. Node.js 22 이상을 설치합니다. (https://nodejs.org)
2. 저장소를 받아서 `claude/upbeat-gauss-h46nbs` 브랜치를 엽니다.
3. 폴더 안에 `.env.local` 파일을 만들고 아래처럼 적습니다. 이 파일은 GitHub에 올라가지 않습니다.

   ```
   ADMIN_PASSWORD=열 글자 넘는 비밀번호
   ANTHROPIC_API_KEY=AI 키 (없으면 이 줄은 빼도 됩니다)
   ```

4. `npm install`을 하고 `npm run dev`를 실행합니다.
5. http://localhost:3000/helper/admin 에서 로그인하고 가격 파일을 불러와 저장합니다.
6. http://localhost:3000/helper 를 봅니다.

내 컴퓨터에서 저장한 가격과 횟수는 `.helper-data.json`에 들어갑니다. 이 파일도 GitHub에 올라가지 않습니다.

## 인터넷에 열 때 (Vercel)

Vercel 프로젝트의 환경변수에 넣습니다.

| 이름 | 내용 | 없으면 |
|---|---|---|
| `ADMIN_PASSWORD` | 가격표 화면 비밀번호, 10자 이상 | 가격표 화면이 잠김 |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | 가격표와 횟수를 저장하는 곳 | 가격 저장과 AI가 꺼짐 |
| `ANTHROPIC_API_KEY` | AI 키 | 아파트 찾기가 숨고, 말로 적은 건 낱말만 보고 되물음 |
| `DAILY_TOTAL_LIMIT` | 하루 전체 AI 횟수, 기본 100 | 100 |
| `HELPER_AI_MODEL` | 다른 AI 모델을 쓸 때만 | 기본 모델 |
| `PRICE_TABLE_JSON` | 저장소 대신 가격표를 넣을 때만 | 저장된 가격표 사용 |

## 2차 검토 반영 후 설정

- 운영 관리자 로그인에는 비밀번호와 다른 무작위 HELPER_SESSION_SECRET(32자 이상)이 필요합니다. 비밀번호나 이 값을 바꾸면 기존 로그인이 풀립니다. 연속 10회 실패 시 마지막 실패로부터 15분간 제한합니다.
- 기존 가격표 키 24와 30은 각각 20~25평, 31~35평을 뜻합니다. 새 키 28, 38, 41은 각각 26~30평, 36~40평, 41평 이상입니다. 키는 평형 구간을 구분하는 값입니다. 공개 전 사장님이 각 구간의 가격을 확인해 주세요. 빈 구간은 별도 상담으로 표시합니다. 거주·확장·천장·철거 조건은 상담 정보로만 전달합니다.
- HELPER_PARSE_MODEL은 공사 분류 전용 모델 이름입니다. 미설정 시 공통 모델을 씁니다. 실제 사용 가능 여부와 단가는 공급자 계정에서 확인하세요.
- 월 AI 요청 한도 HELPER_MONTHLY_CALLS 기본값은 1000입니다. 날짜와 월은 한국 시간 기준입니다. 단지명 검색 성공 결과는 7일간 재사용합니다. 캐시 조회도 방문자·IP·일일 요청 제한을 적용하지만 AI 예산은 차감하지 않습니다.
- HELPER_DAILY_WON, HELPER_MONTHLY_WON은 선택 사항입니다. 값이 없거나 0이면 해당 원화 제한이 꺼집니다. 활성화 시 HELPER_HOME_WON, HELPER_PARSE_WON에 각 요청의 예상 최대 비용을 정수 원으로 설정하세요. 단가가 없는 기능은 호출을 중단합니다. 시도 전에 예상액을 차감하며 실패해도 환급하지 않습니다. 한도 도달 시 수동 선택과 낱말 인식이 가능합니다.
- Redis의 helper:usage:날짜:기능:input, output, search에 응답에서 보고된 토큰 및 검색 횟수를 35일 보관합니다. 예상액은 실제 청구액과 다를 수 있습니다.

AI 키를 만든 곳에서도 한 달 사용 한도를 꼭 걸어두세요.

AI는 기능마다 한 사람이 하루 3번, 같은 인터넷 주소에서 하루 30번까지 쓸 수 있고 한국 시간 자정에 다시 채워집니다.
접속 주소를 믿고 세기 때문에 Vercel이 아닌 곳에 올리면 `app/lib/helper/limit.js`의 `ipOf`를 그 서비스에 맞게 고쳐야 합니다.

## 정식으로 열기 전에

- 도배·장판을 우리 가게 실제 가격으로 바꾸기
- 집 전체 철거비에 욕실·샷시 철거가 들어가는지 정하기
- 진짜 AI 키로 아파트 찾기 열 군데쯤 해보기
- `app/helper/layout.js`의 `robots` 줄 지우기 (지금은 네이버·구글 검색에 안 나오게 막아둠)

## 시험

`npm test`

브라우저 시험은 Chrome을 설치한 환경에서 npm run build 후 node tests/helper/browser.cjs 로 실행합니다. 로컬 시험용 저장소와 AI 응답만 사용합니다.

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
| `HELPER_SESSION_SECRET` | 비밀번호와 다른 아무 글자 32자 이상. `openssl rand -hex 32`로 만들 수 있음 | 인터넷에 올렸을 때 가격표 화면이 잠김 |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | 가격표와 횟수를 저장하는 곳 | 가격 저장과 AI가 꺼짐 |
| `ANTHROPIC_API_KEY` | AI 키 | 아파트를 못 찾고, 손님 말은 낱말만 보고 계산 |
| `DAILY_TOTAL_LIMIT` | 하루 전체 AI 횟수, 기본 100 | 100 |
| `HELPER_MONTHLY_CALLS` | 한 달 AI 횟수. 다 쓰면 낱말만 보고 계산 | 1000 |
| `OPENAI_API_KEY` | 미리보기 그림 AI 키 | 미리보기가 안 보임 |
| `HELPER_PREVIEW_DAILY`, `HELPER_PREVIEW_MONTHLY` | 미리보기 하루, 한 달 장수 | 20, 200 |
| `HELPER_IMAGE_MODEL` | 다른 그림 모델을 쓸 때만 | 기본 모델 |
| `HELPER_AI_MODEL` | 다른 AI 모델을 쓸 때만 | 기본 모델 |
| `PRICE_TABLE_JSON` | 저장소 대신 가격표를 넣을 때만 | 저장된 가격표 사용 |

찾은 아파트는 7일 동안 다시 검색하지 않습니다. 이번 달 AI 사용 횟수는 가격표 화면에 나옵니다. 비밀번호를 10번 틀리면 15분 동안 막힙니다.

AI 키를 만든 곳에서도 한 달 사용 한도를 꼭 걸어두세요.

AI는 한 사람이 말로 묻기 하루 10번, 아파트 찾기 하루 3번, 같은 인터넷 주소에서 하루 30번까지 쓸 수 있고 한국 시간 자정에 다시 채워집니다.
접속 주소를 믿고 세기 때문에 Vercel이 아닌 곳에 올리면 `app/lib/helper/limit.js`의 `ipOf`를 그 서비스에 맞게 고쳐야 합니다.

## 정식으로 열기 전에

- "실크 벽지만", "합지 벽지만" 칸에 손님 판매가 넣기 (기사님 가격은 넣지 않기)
- 장판을 우리 가게 실제 가격으로 바꾸기
- 집 전체 철거비에 욕실·샷시 철거가 들어가는지 정하기
- 진짜 AI 키로 아파트 찾기 열 군데쯤 해보기
- `app/helper/layout.js`의 `robots` 줄 지우기 (지금은 네이버·구글 검색에 안 나오게 막아둠)

## 시험

`npm test`

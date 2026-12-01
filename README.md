# F1 PITWALL

Formula 1 일정·결과·순위·분석·라이브(시뮬레이션)·AI를 한 곳에서 보는 통합 정보 웹사이트.
서울과학기술대학교 웹프로그래밍 텀프로젝트(1인 개발).

- 배포: https://f1-pitwall-3tdu.onrender.com (Render 무료 플랜 — 첫 접속은 서버 기동으로 수십 초 걸릴 수 있음)
- **비공식 팬 프로젝트**입니다. Formula 1·FIA와 관련이 없으며 공식 로고·사진·폰트를 쓰지 않습니다.

## 주요 기능

| 영역 | 내용 |
|---|---|
| 기반 정보 | 대시보드(다음 GP·직전 포디움·요약·순위 Top 5), 일정(KST), 그랑프리 결과, 드라이버·컨스트럭터 순위(격차·변동), 누적 포인트 차트, 드라이버·팀·서킷 프로필, 시즌 아카이브(2010~2026) |
| 시즌 분석 | Driver Stats, 일관성(순위 분포 박스플롯), 드라이버 비교(H2H·팀메이트 예선 격차), 레이스 페이스(클린랩·107% 컷오프), 피트스톱 통계, 언더컷/오버컷, 하이라이트 피드, 뉴스(RSS), 통합 검색 |
| 레이스 데이터 | 라이브 타이밍(과거 레이스를 SSE로 재생하는 **시뮬레이션**), 리플레이(Canvas 트랙맵), 스틴트·타이어 전략, 스피드트랩 |
| AI (Gemini) | 함수 호출로 자체 DB를 조회하는 AI 어시스턴트(근거 데이터 표시), 레이스 요약 리포트, 하이라이트 문장 다듬기 — 숫자는 DB 값만 쓰도록 검증 |
| 참여 | 회원가입·로그인(JWT), 즐겨찾기, Fantasy 포디움 예측·자동 채점·랭킹, 게시판·댓글, 앱 내 알림 |

## 기술 스택

- **프런트:** HTML / CSS / JavaScript(ES 모듈), 멀티페이지. 프레임워크·차트 라이브러리 없이 SVG·Canvas로 직접 구현
- **서버:** Node.js 20+, Express 5, `pg`(SQL 직접 작성), 인증은 Node 내장 `crypto`(scrypt + JWT HS256)
- **DB:** Supabase Postgres
- **데이터:** [Jolpica F1](https://github.com/jolpica/jolpica-f1)(일정·결과·랩·피트스톱), [OpenF1](https://openf1.org)(스틴트·섹터·위치) — 스크립트로 미리 수집해 DB에 저장하고, 화면은 자체 API만 호출
- **AI:** Gemini API(서버에서만 호출, 사용량 한도 적용)
- **배포:** Render (`render.yaml`)

## 실행 방법

```bash
npm install
cp .env.example .env        # DATABASE_URL, JWT_SECRET, GEMINI_API_KEY, AI_MODEL 입력
npm run db:schema           # 테이블 생성
npm run collect -- --year 2026          # 일정·결과·예선 수집
npm run collect:laps -- --year 2026     # 랩·피트스톱 (선택)
npm run collect:openf1                  # OpenF1 스틴트·위치 (선택, 랩 수집 뒤에)
npm run dev                 # http://localhost:3000
```

| 명령 | 설명 |
|---|---|
| `npm run dev` / `npm start` | 서버 실행(개발 모드는 파일 변경 시 재시작) |
| `npm run collect -- --year <YYYY> [--round <N>]` | Jolpica 일정·결과·예선·스프린트 |
| `npm run collect:laps -- --year <YYYY> [--round <N>]` | Jolpica 랩·피트스톱 |
| `npm run collect:openf1 [-- --round <N>]` | OpenF1 레이스 데이터(2026) |
| `npm run collect:all [-- --status]` | 과거 시즌 일괄 수집(호출 한도 시 멈추고 다음 실행에서 이어받음) |
| `npm run collect:colors` / `collect:news` | 팀 컬러 / 뉴스 RSS |
| `npm test` | 테스트(Node 내장 test runner) |

## 디렉터리

```
client/    페이지 HTML, css/, js/(공통 모듈·charts/)
server/    index.js, routes/(API), services/(계산·AI), middleware/(인증), db.js
scripts/   데이터 수집 스크립트
db/        schema.sql
data/      replay/(리플레이 위치 파일), raw/(API 원본 캐시, 커밋 안 함)
```

설계·범위·API 목록은 [`PLAN.md`](PLAN.md), 디자인은 [`DESIGN.md`](DESIGN.md), 페이지 목록은 [`sitemap.md`](sitemap.md).

## 참고

- 라이브 실시간 데이터는 유료라 쓰지 않고, 과거 레이스를 재생하는 시뮬레이션 모드로 보여 줍니다(화면에 표기).
- 시간은 UTC로 저장하고 화면에서 KST로 바꿔 보여 줍니다.
- 데이터 출처: Jolpica F1, OpenF1, Motorsport.com·Autosport·BBC Sport RSS(제목·링크만).

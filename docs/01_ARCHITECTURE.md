# 01_ARCHITECTURE.md — 프로젝트 생성 및 아키텍처

## 1. 목표
초보 개발자도 구조를 이해할 수 있도록 **브라우저 / 서버 / AI / DB**의 역할을 분리한다.

```text
사용자 브라우저
HTML + CSS + JS
      │
      ├─ 숫자 기본 계산(즉시)
      │
      └─ POST /api/analyze
               │
          Node.js Server
          ├─ 입력 재검증
          ├─ 소비지수 계산 검증
          ├─ OpenAI Responses API
          ├─ OpenAI Web Search
          └─ Supabase 저장
```

## 2. 서버를 두는 이유
- OpenAI API 키 보호
- Supabase 서비스 키 보호
- 요청 검증
- AI 출력 스키마 검증
- 웹검색/DB 로직을 한 곳에서 관리

## 3. 초기 설치
권장 Node.js LTS를 사용한다.

```bash
npm init -y
npm install openai @supabase/supabase-js zod
```

개발 편의를 위해 필요하면 `npm install -D vercel`을 추가한다.

## 4. 환경변수
`.env.example`

```env
OPENAI_API_KEY=
OPENAI_MODEL=
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

원칙:
- `OPENAI_MODEL`은 배포 시 실제 사용 가능한 모델 ID를 넣는다.
- API 키는 GitHub에 올리지 않는다.
- 브라우저에는 `SUPABASE_SERVICE_ROLE_KEY`를 절대 전달하지 않는다.

## 5. 페이지 구조
MVP는 SPA처럼 한 HTML에서 단계별 섹션을 전환해도 된다.

### 화면 상태
- STEP_1_PROFILE
- STEP_2_FINANCE
- STEP_3_PURCHASE
- STEP_4_LOADING
- STEP_5_RESULT

`state.js`에 현재 입력값을 저장한다.

## 6. API 구성
### `POST /api/analyze`
정량 계산 + AI 설명을 반환한다.

### `POST /api/alternatives`
웹검색을 사용해 대안 소비/저가 대체안을 반환한다.

### `POST /api/motivation`
절약 동기부여 문구와 신뢰할 수 있는 영상/콘텐츠 링크를 반환한다.

MVP 단순화를 원하면 서버에서 3개 작업을 병렬 실행하는 단일 `/api/analyze` 엔드포인트로 합쳐도 된다. 단, 코드 내부 모듈은 분리한다.

## 7. 데이터 흐름
1. 사용자가 목표 유형을 고른다.
2. 월 소득과 지난달 지출을 입력한다.
3. 목표금액과 구매 희망 항목을 입력한다.
4. 브라우저가 기본 계산을 미리 보여준다.
5. 서버가 동일 계산을 재실행한다.
6. 서버는 계산값을 AI에 ‘사실’로 전달한다.
7. AI는 JSON 구조로 설명을 반환한다.
8. 웹검색으로 대안/콘텐츠를 수집한다.
9. 결과를 Supabase에 저장한다.
10. 브라우저가 결과 대시보드를 렌더링한다.

## 8. 외부 API 실패 시 Graceful Degradation
- OpenAI 실패: 기본 점수와 대기기간은 계속 표시하고 “AI 설명을 불러오지 못했습니다.” 표시
- 웹검색 실패: “대안 검색은 잠시 사용할 수 없습니다.” 표시
- Supabase 실패: 분석 결과는 표시하되 저장 실패 토스트 출력

## 9. 성능 원칙
- 첫 화면은 AI 호출 없이 즉시 표시한다.
- AI 호출은 최종 분석 버튼을 눌렀을 때만 실행한다.
- 대안 검색과 동기부여 검색은 가능하면 병렬 처리한다.
- 로딩 중 Skeleton UI를 표시한다.

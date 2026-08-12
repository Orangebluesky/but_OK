# 05_DATABASE_API.md — Supabase DB 및 API 계약

## 1. DB 목적
MVP에서는 다음만 저장한다.
- 익명 세션 또는 사용자 ID
- 목표 유형
- 사용자가 입력한 요약 재정값
- 구매 희망 항목
- 계산 결과
- AI 요약
- 대안 검색 결과 요약
- 생성 시각

민감한 계좌번호, 카드번호, 주민번호는 저장하지 않는다.

## 2. 테이블: `analyses`
권장 스키마:

```sql
create table public.analyses (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  profile_type text not null,
  monthly_income bigint not null,
  last_month_expense bigint not null,
  goal_contribution bigint not null default 0,
  purchase_name text not null,
  purchase_amount bigint not null,
  purchase_reason text,
  score integer not null check (score between 0 and 100),
  base_surplus bigint not null,
  after_purchase bigint not null,
  months_needed integer not null,
  decision_label text not null,
  ai_summary text,
  alternatives jsonb,
  motivation jsonb,
  created_at timestamptz not null default now()
);
```

## 3. RLS
프로덕션에서는 RLS를 켠다.

로그인 없는 MVP의 가장 단순한 방식:
- DB 쓰기는 서버 함수만 수행
- 브라우저가 서비스 역할 키에 접근하지 않음
- 최근 결과 조회도 서버 API를 통해 session_id 기준으로 처리

향후 Supabase Auth를 붙이면 `user_id uuid`를 추가하고 `auth.uid()` 기반 정책으로 전환한다.

## 4. 서버 Supabase 클라이언트
`lib/supabase.js`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
을 서버에서만 사용한다.

## 5. API 계약
### POST `/api/analyze`
Request:
```json
{
  "sessionId": "anon-...",
  "profileType": "saving",
  "monthlyIncome": 2800000,
  "lastMonthExpense": 1850000,
  "goalContribution": 500000,
  "purchaseName": "태블릿",
  "purchaseAmount": 890000,
  "purchaseReason": "자격증 공부",
  "neededBy": "within_3_months"
}
```

Response:
```json
{
  "ok": true,
  "analysisId": "uuid",
  "metrics": {
    "score": 48,
    "baseSurplus": 450000,
    "afterPurchase": -440000,
    "monthsNeeded": 1,
    "decisionLabel": "조금 기다리는 편이 좋아요"
  },
  "ai": {
    "summary": "...",
    "reasons": ["...", "..."],
    "motivation": "..."
  },
  "alternatives": [],
  "contentLinks": []
}
```

## 6. 오류 응답
```json
{
  "ok": false,
  "code": "INVALID_INPUT",
  "message": "구매금액을 확인해주세요."
}
```

오류 코드:
- INVALID_INPUT
- OPENAI_ERROR
- SEARCH_ERROR
- DATABASE_ERROR
- RATE_LIMITED
- INTERNAL_ERROR

## 7. 세션 ID
로그인 없는 MVP에서는 처음 방문 시:
```js
crypto.randomUUID()
```
로 session id를 만들고 localStorage에 저장한다.

이 ID는 보안 인증 수단이 아니라 ‘내 최근 결과 찾기’용 임시 식별자다.

## 8. 저장 정책
- 사용자가 분석 버튼을 누른 요청만 저장
- 빈 입력/검증 실패는 저장하지 않음
- 민감정보 입력 금지 안내
- 향후 개인정보처리방침 필요

# 03_FEATURE_SPEC.md — 기능 및 계산 규칙

## 1. 입력 데이터
```js
{
  profileType: 'saving' | 'self_development' | 'travel' | 'marriage',
  monthlyIncome: 2800000,
  lastMonthExpense: 1850000,
  goalContribution: 500000,
  purchaseName: '태블릿',
  purchaseAmount: 890000,
  purchaseReason: '자격증 공부와 필기',
  neededBy: 'within_3_months'
}
```

## 2. 핵심 계산
### 2.1 월 기본 여유금
```text
baseSurplus = monthlyIncome - lastMonthExpense - goalContribution
```

- 음수면 `0`으로 숨기지 말고 적자 상태를 별도 표시한다.

### 2.2 구매 후 잔여금
```text
afterPurchase = baseSurplus - purchaseAmount
```

### 2.3 구매부담비율
```text
purchaseLoad = purchaseAmount / max(baseSurplus, 1)
```

### 2.4 필요한 대기 개월
정상적인 `baseSurplus > 0`일 때:
```text
monthsNeeded = ceil(purchaseAmount / baseSurplus) - 1
```
- 0 이하 → 지금 가능 후보
- 1 → 약 1개월 후
- 2 → 약 2개월 후
- 3 이상 → 약 3개월 이상 후

단, 위 공식은 단순 MVP 추정치다. 결과 화면에 ‘지난달 지출 패턴이 유지된다는 가정’임을 표시한다.

## 3. 지출 합리성 지수(0~100)
LLM이 만들지 않는다.

### 구성
A. 소비여력 적합도: 50점
B. 목표 보존도: 30점
C. 안전 버퍼: 20점

### A. 소비여력 적합도
- 구매금액 ≤ baseSurplus × 0.5 → 50
- ≤ baseSurplus × 0.8 → 42
- ≤ baseSurplus → 34
- ≤ baseSurplus × 1.5 → 22
- ≤ baseSurplus × 2 → 12
- 그 이상 → 5
- baseSurplus ≤ 0 → 0

### B. 목표 보존도
`goalContribution`은 이미 보호금액으로 차감돼 있으므로, 구매 후에도 `afterPurchase >= 0`이면 30점.
- afterPurchase ≥ baseSurplus × 0.3 → 30
- afterPurchase ≥ 0 → 20
- afterPurchase < 0 → 5
- baseSurplus ≤ 0 → 0

### C. 안전 버퍼
구매 후 여유금이 월소득에서 차지하는 비율을 사용한다.
- afterPurchase ≥ monthlyIncome × 0.15 → 20
- ≥ monthlyIncome × 0.08 → 14
- ≥ 0 → 8
- < 0 → 0

### 최종
```text
score = A + B + C
```
0~100 사이로 clamp.

## 4. 상태 라벨
- 75~100: `지금 구매 가능성이 높아요` (그린)
- 55~74: `조건부 가능` (블루/오렌지)
- 35~54: `조금 기다리는 편이 좋아요` (오렌지)
- 0~34: `현재는 부담이 커요` (레드)

‘안전’, ‘보장’, ‘확실히 살 수 있음’ 같은 단정 표현 금지.

## 5. 목표 유형별 개인화
점수 자체는 동일 계산을 유지하고 **설명과 대안 우선순위**만 다르게 한다.

### 저축형
- 목표금액 보존을 가장 먼저 설명
- 대안: 중고/리퍼/구매 연기/소액 적립

### 자기개발형
- 구매 목적이 학습/업무 효율과 직접 관련 있는지 AI가 설명
- 대안: 대여, 무료 툴, 온라인 강의, 저가 장비

### 여행중심형
- 해당 소비가 예정 여행 자금에 미치는 영향을 설명
- 대안: 렌탈, 저가 대체품, 여행 후 구매

### 결혼준비형
- 중장기 목돈 적립을 보존하는지 강조
- 대안: 구매 시점 연기, 중고/공동사용, 예산 상한 설정

## 6. AI 설명에 전달할 계산값
```js
{
  score,
  baseSurplus,
  afterPurchase,
  monthsNeeded,
  purchaseLoad,
  profileType,
  purchaseName,
  purchaseAmount,
  purchaseReason,
  neededBy
}
```
AI에게 반드시 “이 수치를 변경하거나 재계산하지 말고 설명만 하라”고 지시한다.

## 7. 대안 추천 원칙
‘비슷한 쾌감’은 다음 중 하나로 해석한다.
- 동일 카테고리 저가 제품
- 중고/리퍼/대여
- 체험/단기 이용
- 기능의 80%를 제공하는 저비용 옵션
- 구매 대신 경험으로 대체 가능한 경우 경험형 대안

대안은 최대 3개. 가격이 실시간 검증되지 않으면 금액을 단정하지 않는다.

## 8. 입력 검증
- income: 0 < x ≤ 1,000,000,000
- expense: 0 ≤ x ≤ 1,000,000,000
- goalContribution: 0 ≤ x ≤ income
- purchaseAmount: 0 < x ≤ 1,000,000,000
- purchaseName: 2~80자
- purchaseReason: 0~500자

## 9. 예시 검증 케이스
### Case A
소득 280만 / 지출 150만 / 목표 50만 / 구매 20만
→ baseSurplus 80만, 높은 점수, 지금 가능 후보

### Case B
소득 280만 / 지출 185만 / 목표 50만 / 구매 89만
→ baseSurplus 45만, 구매금액이 여유금보다 큼, 조건부/대기 권고

### Case C
소득 250만 / 지출 230만 / 목표 30만
→ baseSurplus -10만, 구매 여부와 무관하게 적자 경고

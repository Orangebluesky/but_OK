/**
 * ====================================================================
 * BUY:OK AI 소비 의사결정 코치 - 수치 계산 및 합리성 점수 모듈 (lib/scoring.js)
 * ====================================================================
 * 
 * 중요 규칙:
 * 1. 점수(0~100점), 여유금, 필요 대기 개월 수 등 수치 계산은 LLM이 아닌
 *    이 JavaScript 모듈에서 결정론적(Deterministic)으로 100% 정교하게 계산합니다.
 * 2. docs/03_FEATURE_SPEC.md 의 기준 명세를 철저히 준수합니다.
 */

/**
 * 지출 합리성을 평가하고 관련 재정 수치를 종합 계산하는 핵심 함수입니다.
 * 
 * @param {Object} input - 검증이 완료된 정제 입력 데이터
 * @param {number} input.monthlyIncome - 월 소득
 * @param {number} input.lastMonthExpense - 지난달 지출
 * @param {number} input.goalContribution - 이번달 목표 저축액
 * @param {number} input.purchaseAmount - 사고 싶은 물품 가격
 * @returns {Object} 정량적 계산 결과 객체
 */
function calculateFinancialMetrics(input) {
  const { monthlyIncome, lastMonthExpense, goalContribution, purchaseAmount } = input;

  // ------------------------------------------------------------------
  // 1. 핵심 금액 수치 계산
  // ------------------------------------------------------------------
  
  // 1.1 월 기본 여유금 (baseSurplus) = 월소득 - 지난달지출 - 목표저축액
  const baseSurplus = monthlyIncome - lastMonthExpense - goalContribution;

  // 1.2 구매 후 잔여 여유금 (afterPurchase) = 기본 여유금 - 구매 가격
  const afterPurchase = baseSurplus - purchaseAmount;

  // 1.3 구매 부담 비율 (purchaseLoad) = 구매 금액 / max(기본 여유금, 1)
  const purchaseLoad = Number((purchaseAmount / Math.max(baseSurplus, 1)).toFixed(2));

  // 1.4 안전하게 구매하기 위해 필요한 대기 개월 수 (monthsNeeded)
  let monthsNeeded = 0;
  if (baseSurplus > 0) {
    // 여유금이 있는 경우: ceil(구매가격 / 기본여유금) - 1
    const rawMonths = Math.ceil(purchaseAmount / baseSurplus) - 1;
    monthsNeeded = Math.max(0, rawMonths);
  } else {
    // 여유금이 없거나 적자인 경우: 최소 3개월 이상의 대기 권고
    monthsNeeded = 3;
  }

  // ------------------------------------------------------------------
  // 2. 지출 합리성 지수 점수(0~100점) 세부 항목 계산
  // docs/03_FEATURE_SPEC.md 기준
  // ------------------------------------------------------------------
  
  let scoreA = 0; // A. 소비여력 적합도 (50점 만점)
  let scoreB = 0; // B. 목표 보존도 (30점 만점)
  let scoreC = 0; // C. 안전 버퍼 (20점 만점)

  // A. 소비여력 적합도 (최대 50점)
  if (baseSurplus <= 0) {
    scoreA = 0;
  } else if (purchaseAmount <= baseSurplus * 0.5) {
    scoreA = 50;
  } else if (purchaseAmount <= baseSurplus * 0.8) {
    scoreA = 42;
  } else if (purchaseAmount <= baseSurplus) {
    scoreA = 34;
  } else if (purchaseAmount <= baseSurplus * 1.5) {
    scoreA = 22;
  } else if (purchaseAmount <= baseSurplus * 2.0) {
    scoreA = 12;
  } else {
    scoreA = 5;
  }

  // B. 목표 보존도 (최대 30점)
  if (baseSurplus <= 0) {
    scoreB = 0;
  } else if (afterPurchase >= baseSurplus * 0.3) {
    scoreB = 30;
  } else if (afterPurchase >= 0) {
    scoreB = 20;
  } else {
    scoreB = 5;
  }

  // C. 안전 버퍼 (최대 20점)
  if (afterPurchase >= monthlyIncome * 0.15) {
    scoreC = 20;
  } else if (afterPurchase >= monthlyIncome * 0.08) {
    scoreC = 14;
  } else if (afterPurchase >= 0) {
    scoreC = 8;
  } else {
    scoreC = 0;
  }

  // 최종 합산 및 0~100 범위 클램핑 (Clamp)
  const totalScore = Math.min(100, Math.max(0, scoreA + scoreB + scoreC));

  // ------------------------------------------------------------------
  // 3. 상태 라벨 및 UI 스타일 정보 매핑
  // ------------------------------------------------------------------
  let decisionLabel = '';
  let decisionType = ''; // SUCCESS | CONDITIONAL | WAIT | HIGH_RISK
  let recommendTimeline = '';

  if (totalScore >= 75) {
    decisionLabel = '지금 구매 가능성이 높아요';
    decisionType = 'SUCCESS';
    recommendTimeline = '지금 구매 가능';
  } else if (totalScore >= 55) {
    decisionLabel = '조건부 가능';
    decisionType = 'CONDITIONAL';
    recommendTimeline = monthsNeeded > 0 ? `약 ${monthsNeeded}개월 후 구매 추천` : '이번 달 여유 범위 내 고려 가능';
  } else if (totalScore >= 35) {
    decisionLabel = '조금 기다리는 편이 좋아요';
    decisionType = 'WAIT';
    recommendTimeline = `약 ${Math.max(1, monthsNeeded)}개월 동안 모아서 구매 추천`;
  } else {
    decisionLabel = '현재는 부담이 커요';
    decisionType = 'HIGH_RISK';
    recommendTimeline = '약 3개월 이상 재정 여유 확보 권고';
  }

  // ------------------------------------------------------------------
  // 4. 결과 반환
  // ------------------------------------------------------------------
  return {
    score: totalScore,
    scoreBreakdown: {
      capacityScore: scoreA,
      goalScore: scoreB,
      bufferScore: scoreC
    },
    baseSurplus,
    afterPurchase,
    purchaseLoad,
    monthsNeeded,
    decisionLabel,
    decisionType,
    recommendTimeline
  };
}

module.exports = {
  calculateFinancialMetrics
};

/**
 * lib/scoring.js 및 lib/validation.js 단위 테스트 스크립트
 */
const { validateAnalysisInput } = require('../lib/validation');
const { calculateFinancialMetrics } = require('../lib/scoring');

console.log('=== BUY:OK 단위 테스트 시작 ===\n');

// Case A
const caseAInput = {
  profileType: 'saving',
  monthlyIncome: 2800000,
  lastMonthExpense: 1500000,
  goalContribution: 500000,
  purchaseName: '무선 이어폰',
  purchaseAmount: 200000,
  purchaseReason: '출퇴근용'
};

const valA = validateAnalysisInput(caseAInput);
console.log('Case A 검증결과:', valA.isValid);
const resA = calculateFinancialMetrics(valA.sanitizedData);
console.log('Case A 계산결과:', {
  score: resA.score,
  baseSurplus: resA.baseSurplus,
  afterPurchase: resA.afterPurchase,
  monthsNeeded: resA.monthsNeeded,
  label: resA.decisionLabel
});
console.log('---');

// Case B
const caseBInput = {
  profileType: 'self_development',
  monthlyIncome: 2800000,
  lastMonthExpense: 1850000,
  goalContribution: 500000,
  purchaseName: '태블릿',
  purchaseAmount: 890000,
  purchaseReason: '자격증 공부'
};

const valB = validateAnalysisInput(caseBInput);
console.log('Case B 검증결과:', valB.isValid);
const resB = calculateFinancialMetrics(valB.sanitizedData);
console.log('Case B 계산결과:', {
  score: resB.score,
  baseSurplus: resB.baseSurplus,
  afterPurchase: resB.afterPurchase,
  monthsNeeded: resB.monthsNeeded,
  label: resB.decisionLabel
});
console.log('---');

// Case C
const caseCInput = {
  profileType: 'travel',
  monthlyIncome: 2500000,
  lastMonthExpense: 2300000,
  goalContribution: 300000,
  purchaseName: '운동화',
  purchaseAmount: 100000,
  purchaseReason: '러닝용'
};

const valC = validateAnalysisInput(caseCInput);
console.log('Case C 검증결과:', valC.isValid);
const resC = calculateFinancialMetrics(valC.sanitizedData);
console.log('Case C 계산결과:', {
  score: resC.score,
  baseSurplus: resC.baseSurplus,
  afterPurchase: resC.afterPurchase,
  monthsNeeded: resC.monthsNeeded,
  label: resC.decisionLabel
});

console.log('\n=== 단위 테스트 완료 ===');

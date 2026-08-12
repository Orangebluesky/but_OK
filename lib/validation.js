/**
 * ====================================================================
 * BUY:OK AI 소비 의사결정 코치 - 입력 데이터 검증 모듈 (lib/validation.js)
 * ====================================================================
 * 
 * 이 모듈은 사용자가 입력을 제출했을 때, 백엔드 및 프론트엔드에서
 * 유효성 검사(Validation)를 수행하여 잘못된 데이터나 비정상적인 수치가
 * 시스템으로 흘러 들어가지 않도록 보호하는 역할을 담당합니다.
 */

// docs/03_FEATURE_SPEC.md 의 검증 기준을 상수로 정의
const VALIDATION_RULES = {
  MIN_INCOME: 1, // 월 소득 최소 1원 이상
  MAX_INCOME: 1000000000, // 월 소득 최대 10억 원 이하
  MIN_EXPENSE: 0, // 지난달 지출 최소 0원 이상
  MAX_EXPENSE: 1000000000, // 지난달 지출 최대 10억 원 이하
  MIN_PURCHASE_AMOUNT: 1, // 구매 가격 최소 1원 이상
  MAX_PURCHASE_AMOUNT: 1000000000, // 구매 가격 최대 10억 원 이하
  MIN_NAME_LENGTH: 2, // 구매 항목 이름 최소 2자 이상
  MAX_NAME_LENGTH: 80, // 구매 항목 이름 최대 80자 이하
  MAX_REASON_LENGTH: 500, // 필요 이유 최대 500자 이하
  
  // 허용된 4가지 목표 유형 (PRD.md 기준)
  ALLOWED_PROFILE_TYPES: ['saving', 'self_development', 'travel', 'marriage']
};

/**
 * 사용자의 분석 요청 입력 데이터를 종합적으로 검증하는 함수입니다.
 * 
 * @param {Object} input - 검증할 입력 데이터 객체
 * @returns {Object} { isValid: boolean, error: string | null, sanitizedData: Object | null }
 */
function validateAnalysisInput(input) {
  // 입력 객체가 비어있거나 객체가 아닌 경우 처리
  if (!input || typeof input !== 'object') {
    return {
      isValid: false,
      error: '유효한 입력 데이터가 전달되지 않았습니다.',
      sanitizedData: null
    };
  }

  // 1. 프로필 목표 유형 검증 (profileType)
  const profileType = String(input.profileType || '').trim();
  if (!VALIDATION_RULES.ALLOWED_PROFILE_TYPES.includes(profileType)) {
    return {
      isValid: false,
      error: '올바른 목표 유형(저축형, 자기개발형, 여행중심형, 결혼준비형)을 선택해주세요.',
      sanitizedData: null
    };
  }

  // 2. 월 소득 검증 (monthlyIncome)
  const monthlyIncome = Number(input.monthlyIncome);
  if (isNaN(monthlyIncome) || monthlyIncome < VALIDATION_RULES.MIN_INCOME || monthlyIncome > VALIDATION_RULES.MAX_INCOME) {
    return {
      isValid: false,
      error: '월 소득은 1원 이상 10억 원 이하의 정수로 입력해주세요.',
      sanitizedData: null
    };
  }

  // 3. 지난달 지출 검증 (lastMonthExpense)
  const lastMonthExpense = Number(input.lastMonthExpense);
  if (isNaN(lastMonthExpense) || lastMonthExpense < VALIDATION_RULES.MIN_EXPENSE || lastMonthExpense > VALIDATION_RULES.MAX_EXPENSE) {
    return {
      isValid: false,
      error: '지난달 지출은 0원 이상 10억 원 이하의 정수로 입력해주세요.',
      sanitizedData: null
    };
  }

  // 4. 목표저축/투자액 검증 (goalContribution)
  const goalContribution = Number(input.goalContribution || 0);
  if (isNaN(goalContribution) || goalContribution < 0 || goalContribution > monthlyIncome) {
    return {
      isValid: false,
      error: '이번달 목표 저축액은 0원 이상 월 소득 이하로 입력해주세요.',
      sanitizedData: null
    };
  }

  // 5. 구매 항목 이름 검증 (purchaseName)
  const purchaseName = String(input.purchaseName || '').trim();
  if (purchaseName.length < VALIDATION_RULES.MIN_NAME_LENGTH || purchaseName.length > VALIDATION_RULES.MAX_NAME_LENGTH) {
    return {
      isValid: false,
      error: `구매 항목 이름은 ${VALIDATION_RULES.MIN_NAME_LENGTH}자 이상 ${VALIDATION_RULES.MAX_NAME_LENGTH}자 이하로 입력해주세요.`,
      sanitizedData: null
    };
  }

  // 6. 구매 항목 가격 검증 (purchaseAmount)
  const purchaseAmount = Number(input.purchaseAmount);
  if (isNaN(purchaseAmount) || purchaseAmount < VALIDATION_RULES.MIN_PURCHASE_AMOUNT || purchaseAmount > VALIDATION_RULES.MAX_PURCHASE_AMOUNT) {
    return {
      isValid: false,
      error: '구매하려는 가격은 1원 이상 10억 원 이하의 정수로 입력해주세요.',
      sanitizedData: null
    };
  }

  // 7. 구매 이유 검증 (purchaseReason)
  const purchaseReason = String(input.purchaseReason || '').trim();
  if (purchaseReason.length > VALIDATION_RULES.MAX_REASON_LENGTH) {
    return {
      isValid: false,
      error: `구매 목적 및 이유는 최대 ${VALIDATION_RULES.MAX_REASON_LENGTH}자 이하로 작성해주세요.`,
      sanitizedData: null
    };
  }

  // 8. 필요 시점 옵션 정제 (neededBy)
  const neededBy = String(input.neededBy || 'immediately').trim();

  // 모든 검증을 통과한 경우 정제된 데이터 반환
  return {
    isValid: true,
    error: null,
    sanitizedData: {
      profileType,
      monthlyIncome: Math.floor(monthlyIncome),
      lastMonthExpense: Math.floor(lastMonthExpense),
      goalContribution: Math.floor(goalContribution),
      purchaseName,
      purchaseAmount: Math.floor(purchaseAmount),
      purchaseReason,
      neededBy
    }
  };
}

module.exports = {
  VALIDATION_RULES,
  validateAnalysisInput
};

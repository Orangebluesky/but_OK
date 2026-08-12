/**
 * ====================================================================
 * BUY:OK AI 소비 의사결정 코치 - 상태 관리 모듈 (public/js/state.js)
 * ====================================================================
 * 
 * 애플리케이션의 현재 화면 단계(Step), 사용자의 입력 폼 데이터,
 * 그리고 익명 세션 ID 관리 및 로컬 저장소(localStorage) 동기화를 담당합니다.
 */

// 단계 상수 정의
const STEPS = {
  PROFILE: 1,  // 1단계: 목표 유형 선택
  FINANCE: 2,  // 2단계: 재정 정보 입력
  PURCHASE: 3, // 3단계: 사고 싶은 항목 입력
  LOADING: 4,  // 4단계: AI 계산 및 대안 검색 로딩
  RESULT: 5    // 5단계: 지출 합리성 결과 대시보드
};

// 애플리케이션 전역 상태 객체
const AppState = {
  currentStep: STEPS.PROFILE,
  
  // 익명 세션 ID (localStorage에 저장하여 재방문 시 최근 결과 조회에 활용)
  sessionId: getOrCreateSessionId(),

  // 사용자가 각 단계에서 입력한 데이터
  formData: {
    profileType: 'saving',       // saving | self_development | travel | marriage
    monthlyIncome: 2800000,      // 월 소득 (기본값 예시)
    lastMonthExpense: 1850000,   // 지난달 지출
    goalContribution: 500000,    // 이번달 목표 저축액
    purchaseName: '',            // 사고 싶은 물품명
    purchaseAmount: 0,           // 물품 가격
    purchaseReason: '',          // 필요 이유
    neededBy: 'immediately'      // 필요 시점
  },

  // 서버로부터 응답받은 분석 결과
  analysisResult: null
};

/**
 * 익명 세션 ID를 생성하거나 기존 세션 ID를 가져오는 함수
 */
function getOrCreateSessionId() {
  const STORAGE_KEY = 'buyok_session_id';
  let id = localStorage.getItem(STORAGE_KEY);
  
  if (!id) {
    // crypto.randomUUID() 지원 여부 확인 후 생성
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      id = `anon-${crypto.randomUUID()}`;
    } else {
      id = `anon-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    }
    localStorage.setItem(STORAGE_KEY, id);
  }
  
  return id;
}

/**
 * 상태 업데이트 도우미 함수
 */
function updateFormData(key, value) {
  AppState.formData[key] = value;
}

function setCurrentStep(stepNumber) {
  if (stepNumber >= STEPS.PROFILE && stepNumber <= STEPS.RESULT) {
    AppState.currentStep = stepNumber;
  }
}

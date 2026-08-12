/**
 * ====================================================================
 * BUY:OK AI 소비 의사결정 코치 - 메인 컨트롤러 (public/js/app.js)
 * ====================================================================
 * 
 * 애플리케이션 진입점으로서 이벤트 리스너 바인딩, 입력 폼 인터랙션,
 * API 비동기 분석 요청 통신 및 새로고침 시 기존 세션 복원을 총괄합니다.
 */

document.addEventListener('DOMContentLoaded', async () => {
  console.log('[BUY:OK] 앱이 초기화되었습니다. 익명 세션 ID:', AppState.sessionId);

  // 1. 이벤트 리스너 등록
  initGoalSelectionEvents();
  initFormInputEvents();
  initNavigationEvents();

  // 2. 새로고침 시 이전 세션 결과 복원 시도
  await restorePreviousAnalysis();

  // 3. 초기 1단계 화면 표시
  UI.renderStep(AppState.currentStep);
});

/**
 * 1단계: 목표 유형 카드 선택 이벤트 초기화
 */
function initGoalSelectionEvents() {
  const goalCards = document.querySelectorAll('.goal-card');
  const nextBtnStep1 = document.getElementById('btn-next-step-1');

  goalCards.forEach(card => {
    card.addEventListener('click', () => {
      // 선택 클래스 토글
      goalCards.forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');

      const selectedProfile = card.getAttribute('data-profile');
      updateFormData('profileType', selectedProfile);

      // 다음 버튼 활성화
      if (nextBtnStep1) nextBtnStep1.disabled = false;
    });
  });
}

/**
 * 2단계 & 3단계: 입력 폼 실시간 실시간 미리보기 및 입력값 업데이트
 */
function initFormInputEvents() {
  // 2단계 재정 입력 필드
  const incomeInput = document.getElementById('input-income');
  const expenseInput = document.getElementById('input-expense');
  const goalInput = document.getElementById('input-goal');
  const baseSurplusPreview = document.getElementById('preview-base-surplus');

  // 실시간 여유금 계산 업데이트 함수
  const updateSurplusPreview = () => {
    const income = Number(incomeInput?.value) || 0;
    const expense = Number(expenseInput?.value) || 0;
    const goal = Number(goalInput?.value) || 0;

    updateFormData('monthlyIncome', income);
    updateFormData('lastMonthExpense', expense);
    updateFormData('goalContribution', goal);

    const surplus = ClientCalculator.calculateBaseSurplus(income, expense, goal);
    if (baseSurplusPreview) {
      baseSurplusPreview.textContent = ClientCalculator.formatKRW(surplus);
      if (surplus < 0) {
        baseSurplusPreview.style.color = 'var(--danger)';
      } else {
        baseSurplusPreview.style.color = 'var(--primary)';
      }
    }
  };

  if (incomeInput) incomeInput.addEventListener('input', updateSurplusPreview);
  if (expenseInput) expenseInput.addEventListener('input', updateSurplusPreview);
  if (goalInput) goalInput.addEventListener('input', updateSurplusPreview);

  // 3단계 구매 입력 필드
  const nameInput = document.getElementById('input-purchase-name');
  const amountInput = document.getElementById('input-purchase-amount');
  const reasonInput = document.getElementById('input-purchase-reason');
  const neededBySelect = document.getElementById('select-needed-by');

  if (nameInput) {
    nameInput.addEventListener('input', (e) => updateFormData('purchaseName', e.target.value));
  }
  if (amountInput) {
    amountInput.addEventListener('input', (e) => updateFormData('purchaseAmount', Number(e.target.value) || 0));
  }
  if (reasonInput) {
    reasonInput.addEventListener('input', (e) => updateFormData('purchaseReason', e.target.value));
  }
  if (neededBySelect) {
    neededBySelect.addEventListener('change', (e) => updateFormData('neededBy', e.target.value));
  }
}

/**
 * 단계 이동 버튼 네비게이션 이벤트
 */
function initNavigationEvents() {
  // Step 1 -> Step 2
  document.getElementById('btn-next-step-1')?.addEventListener('click', () => {
    setCurrentStep(STEPS.FINANCE);
    UI.renderStep(AppState.currentStep);
  });

  // Step 2 -> Step 1 (이전)
  document.getElementById('btn-prev-step-2')?.addEventListener('click', () => {
    setCurrentStep(STEPS.PROFILE);
    UI.renderStep(AppState.currentStep);
  });

  // Step 2 -> Step 3 (다음)
  document.getElementById('btn-next-step-2')?.addEventListener('click', () => {
    const income = AppState.formData.monthlyIncome;
    if (!income || income <= 0) {
      UI.showToast('월 소득을 올바르게 입력해 주세요.');
      return;
    }
    setCurrentStep(STEPS.PURCHASE);
    UI.renderStep(AppState.currentStep);
  });

  // Step 3 -> Step 2 (이전)
  document.getElementById('btn-prev-step-3')?.addEventListener('click', () => {
    setCurrentStep(STEPS.FINANCE);
    UI.renderStep(AppState.currentStep);
  });

  // Step 3 -> 제출 및 분석 실행 (Step 4 -> Step 5)
  document.getElementById('btn-submit-analysis')?.addEventListener('click', async () => {
    const name = AppState.formData.purchaseName.trim();
    const amount = AppState.formData.purchaseAmount;

    if (!name || name.length < 2) {
      UI.showToast('사고 싶은 물품 이름을 2자 이상 입력해 주세요.');
      return;
    }
    if (!amount || amount <= 0) {
      UI.showToast('구매 가격을 1원 이상 입력해 주세요.');
      return;
    }

    // 4단계 로딩 화면으로 이동
    setCurrentStep(STEPS.LOADING);
    UI.renderStep(AppState.currentStep);

    // 로딩 메시지 애니메이션 시작
    startLoadingAnimation();

    try {
      // 백엔드 API 호출
      const payload = {
        sessionId: AppState.sessionId,
        ...AppState.formData
      };

      const response = await ApiClient.requestAnalysis(payload);
      AppState.analysisResult = response;

      // 5단계 결과 화면으로 이동
      setCurrentStep(STEPS.RESULT);
      UI.renderStep(AppState.currentStep);
      UI.renderResultDashboard(response);

      if (response.dbSaved === false) {
        UI.showToast('분석 결과는 표시되었으나, DB 저장에 실패했습니다.');
      } else {
        UI.showToast('성공적으로 분석이 완료되었습니다!');
      }

    } catch (err) {
      console.error('[BUY:OK] 분석 요청 처리 오류:', err.message);
      UI.showToast(`오류 발생: ${err.message}`);
      
      // 실패 시 3단계로 돌아감
      setCurrentStep(STEPS.PURCHASE);
      UI.renderStep(AppState.currentStep);
    }
  });

  // 결과 화면에서 "다시 분석하기" 버튼
  document.getElementById('btn-restart')?.addEventListener('click', () => {
    setCurrentStep(STEPS.PROFILE);
    UI.renderStep(AppState.currentStep);
  });
}

/**
 * 4단계 로딩 애니메이션
 */
function startLoadingAnimation() {
  const steps = [
    document.getElementById('loading-step-1'),
    document.getElementById('loading-step-2'),
    document.getElementById('loading-step-3')
  ];

  steps.forEach(s => s?.classList.remove('active'));
  if (steps[0]) steps[0].classList.add('active');

  setTimeout(() => {
    if (steps[1]) {
      steps[0]?.classList.remove('active');
      steps[1].classList.add('active');
    }
  }, 1500);

  setTimeout(() => {
    if (steps[2]) {
      steps[1]?.classList.remove('active');
      steps[2].classList.add('active');
    }
  }, 3000);
}

/**
 * 새로고침 시 세션 기반 이전 분석 복원
 */
async function restorePreviousAnalysis() {
  if (!AppState.sessionId) return;
  try {
    const previousResult = await ApiClient.fetchLatestAnalysis(AppState.sessionId);

    if (previousResult && previousResult.ok) {
      console.log('[BUY:OK] 이전 세션의 최근 분석 결과를 복원했습니다.');
      AppState.analysisResult = previousResult;
      UI.showToast('이전에 실행했던 소비 분석 결과를 불러왔습니다.');
    }
  } catch (e) {
    // 이전 분석이 없는 최초 접속시 정상적인 흐름
    console.log('[BUY:OK] 최근 분석 기록이 없습니다. 신규 분석을 진행합니다.');
  }
}

/**
 * ====================================================================
 * BUY:OK AI 소비 의사결정 코치 - 클라이언트 로컬 계산기 (public/js/calculator.js)
 * ====================================================================
 * 
 * 브라우저 단에서 사용자가 숫자 입력 시 서버 호출 전 즉각적인
 * 미리보기(월 여유금, 구매 후 남는 잔여금, 대기 필요 개월 수)를 
 * 0.1초 만에 시각화해 주기 위한 경량화 계산기 모듈입니다.
 */

const ClientCalculator = {
  /**
   * 월 기본 여유금 계산 (월소득 - 지난달지출 - 목표저축액)
   */
  calculateBaseSurplus(income, expense, goal) {
    const inc = Number(income) || 0;
    const exp = Number(expense) || 0;
    const g = Number(goal) || 0;
    return inc - exp - g;
  },

  /**
   * 구매 후 잔여금 계산
   */
  calculateAfterPurchase(baseSurplus, purchaseAmount) {
    const surplus = Number(baseSurplus) || 0;
    const amount = Number(purchaseAmount) || 0;
    return surplus - amount;
  },

  /**
   * 필요 대기 개월 수 추정
   */
  estimateMonthsNeeded(purchaseAmount, baseSurplus) {
    const amount = Number(purchaseAmount) || 0;
    const surplus = Number(baseSurplus) || 0;

    if (surplus <= 0) return 3; // 적자 또는 여유금 없을 때 3개월 이상
    if (amount <= surplus) return 0; // 즉시 가능 범위

    return Math.ceil(amount / surplus) - 1;
  },

  /**
   * 통화 금액 한글 쉼표 포맷팅 (예: 2800000 -> "2,800,000원")
   */
  formatKRW(amount) {
    const val = Number(amount) || 0;
    return `${val.toLocaleString('ko-KR')}원`;
  }
};

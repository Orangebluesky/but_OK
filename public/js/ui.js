/**
 * ====================================================================
 * BUY:OK AI 소비 의사결정 코치 - UI 렌더링 & DOM 관리 모듈 (public/js/ui.js)
 * ====================================================================
 * 
 * 5단계 스퍼(Stepper) 화면 전환, 원형 점수 게이지 링 애니메이션,
 * 카드 강조 효과, 토스트 알림 메시지 출력 등 화면 바인딩 전반을 담당합니다.
 */

const UI = {
  /**
   * 지정한 스텝 번호(1~5)로 화면을 전환합니다.
   */
  renderStep(stepNumber) {
    // 1. 모든 섹션 숨기기
    document.querySelectorAll('.card-section').forEach(sec => {
      sec.style.display = 'none';
    });

    // 2. 현재 스텝 섹션 보이기
    const targetSection = document.getElementById(`step-section-${stepNumber}`);
    if (targetSection) {
      targetSection.style.display = 'flex';
    }

    // 3. 상단 Stepper 바 상태 업데이트
    document.querySelectorAll('.step-item').forEach(item => {
      const stepVal = Number(item.getAttribute('data-step'));
      item.classList.remove('active', 'completed');

      if (stepVal === stepNumber) {
        item.classList.add('active');
      } else if (stepVal < stepNumber) {
        item.classList.add('completed');
      }
    });

    // 화면 상단으로 스크롤 이동
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  /**
   * 토스트 메시지를 화면 하단에 띄웁니다.
   */
  showToast(message) {
    let toastEl = document.getElementById('global-toast');
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'global-toast';
      toastEl.className = 'toast';
      document.body.appendChild(toastEl);
    }

    toastEl.textContent = message;
    toastEl.classList.add('show');

    setTimeout(() => {
      toastEl.classList.remove('show');
    }, 3200);
  },

  /**
   * 원형 게이지 차트 애니메이션 및 점수 세팅
   */
  renderGauge(score, decisionType) {
    const circleProgress = document.getElementById('gauge-progress-circle');
    const scoreText = document.getElementById('gauge-score-value');
    
    if (!circleProgress || !scoreText) return;

    // 0~100 범위 점수 텍스트 표시
    scoreText.textContent = `${score}%`;

    // SVG 원 둘레 계산 (r=70 일 때 둘레 약 440)
    const circumference = 440;
    const offset = circumference - (score / 100) * circumference;
    
    // 색상 적용
    let strokeColor = 'var(--primary)';
    if (score >= 75) strokeColor = 'var(--success)';
    else if (score >= 55) strokeColor = 'var(--primary)';
    else if (score >= 35) strokeColor = 'var(--warning)';
    else strokeColor = 'var(--danger)';

    circleProgress.style.stroke = strokeColor;
    
    // 애니메이션 렌더링
    setTimeout(() => {
      circleProgress.style.strokeDashoffset = offset;
    }, 100);
  },

  /**
   * 5단계 결과 대시보드 데이터 바인딩
   */
  renderResultDashboard(result) {
    const { metrics, ai, alternatives, contentLinks } = result;

    // 1. 게이지 차트 렌더링
    this.renderGauge(metrics.score, metrics.decisionType);

    // 2. 추천 의사결정 상태 바인딩
    const badgeEl = document.getElementById('result-badge');
    const timelineEl = document.getElementById('result-timeline');
    const aiSummaryEl = document.getElementById('result-ai-summary');

    if (badgeEl) {
      badgeEl.textContent = metrics.decisionLabel;
      badgeEl.className = 'badge';
      
      if (metrics.score >= 75) badgeEl.classList.add('badge-success');
      else if (metrics.score >= 55) badgeEl.classList.add('badge-conditional');
      else if (metrics.score >= 35) badgeEl.classList.add('badge-wait');
      else badgeEl.classList.add('badge-danger');
    }

    if (timelineEl) {
      timelineEl.textContent = metrics.recommendTimeline || `${metrics.monthsNeeded}개월 후 추천`;
    }

    if (aiSummaryEl) {
      aiSummaryEl.textContent = ai.summary || '소비 지수 분석 결과가 정상 작성되었습니다.';
    }

    // 3. 주요 재정 metrics 수치 카드
    const baseSurplusVal = document.getElementById('metric-base-surplus');
    const afterPurchaseVal = document.getElementById('metric-after-purchase');
    const monthsNeededVal = document.getElementById('metric-months-needed');

    if (baseSurplusVal) baseSurplusVal.textContent = ClientCalculator.formatKRW(metrics.baseSurplus);
    if (afterPurchaseVal) afterPurchaseVal.textContent = ClientCalculator.formatKRW(metrics.afterPurchase);
    if (monthsNeededVal) monthsNeededVal.textContent = metrics.monthsNeeded === 0 ? '지금 바로 가능' : `약 ${metrics.monthsNeeded}개월 대기`;

    // 4. 이유 3가지 목록 렌더링
    const reasonsContainer = document.getElementById('result-reasons-list');
    if (reasonsContainer && Array.isArray(ai.reasons)) {
      reasonsContainer.innerHTML = ai.reasons.map(r => `
        <li style="margin-bottom: 6px; font-size: 0.938rem; color: var(--text-sub);">
          • ${r}
        </li>
      `).join('');
    }

    // 5. 대안 카드리스트 렌더링
    const altContainer = document.getElementById('result-alternatives-list');
    if (altContainer && Array.isArray(alternatives)) {
      altContainer.innerHTML = alternatives.map(alt => `
        <div class="alt-card">
          <div class="alt-header">
            <span class="alt-title">💡 ${alt.title}</span>
            <span class="alt-price">${alt.estimatedPriceText || '가격 변동'}</span>
          </div>
          <p class="alt-why">${alt.whySimilar}</p>
          ${alt.sourceUrl ? `
            <a href="${alt.sourceUrl}" target="_blank" rel="noopener noreferrer" class="alt-source">
              🔗 ${alt.sourceTitle || '출처 보기'}
            </a>
          ` : ''}
        </div>
      `).join('');
    }

    // 6. 동기부여 문구 및 추천 링크 렌더링
    const motivationQuote = document.getElementById('result-motivation-quote');
    const linksContainer = document.getElementById('result-content-links');

    if (motivationQuote) {
      motivationQuote.textContent = `“${ai.motivation || '목표를 향해 나아가는 당신의 현명한 소비를 응원합니다!'}”`;
    }

    if (linksContainer && Array.isArray(contentLinks)) {
      linksContainer.innerHTML = contentLinks.map(link => `
        <a href="${link.url}" target="_blank" rel="noopener noreferrer" class="content-link-item">
          🎬 <strong>[${link.source || '추천'}]</strong> ${link.title}
        </a>
      `).join('');
    }
  }
};

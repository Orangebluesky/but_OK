/**
 * ====================================================================
 * BUY:OK AI 소비 의사결정 코치 - OpenAI API 연동 모듈 (lib/openai.js)
 * ====================================================================
 * 
 * 역할:
 * - OpenAI API(Responses API 또는 Chat Completions API)를 호출하여
 *   서버에서 미리 확정된 지출 계산 결과를 바탕으로 친절한 소비 피드백,
 *   대안 검색 및 동기부여 코칭 메시지를 생성합니다.
 * 
 * 보안 및 안정성 규칙:
 * 1. OPENAI_API_KEY는 이 서버 모듈에서만 접근하며 브라우저로 절대 노출하지 않습니다.
 * 2. OPENAI_MODEL 환경 변수를 사용하여 모델 ID를 단일 지점에서 관리합니다.
 * 3. AI가 수치(점수, 여유금, 개월수 등)를 임의로 재계산하거나 수정하지 못하도록 지시합니다.
 * 4. API 실패 시 서비스가 멈추지 않도록 Graceful Degradation (폴백 응답)을 제공합니다.
 */

const { OpenAI } = require('openai');

// 1. OpenAI 클라이언트 인스턴스 초기화
function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === 'your_openai_api_key_here') {
    return null;
  }
  return new OpenAI({ apiKey });
}

/**
 * AI 피드백, 웹검색 대안 및 동기부여 메시지를 생성하는 통합 함수입니다.
 * 
 * @param {Object} data - 분석 대상 데이터
 * @param {Object} data.input - 사용자의 정제된 입력 정보
 * @param {Object} data.metrics - lib/scoring.js에서 확정된 결정론적 수치 결과
 * @returns {Promise<Object>} AI 분석 결과 객체 { aiSummary, reasons, motivation, alternatives, contentLinks }
 */
async function generateAIAnalysis(data) {
  const { input, metrics } = data;

  // 기본 폴백(Fallback) 구조 준비 (API 미설정 또는 호출 실패 시 반환)
  const fallbackResponse = {
    aiSummary: `현재 소비 합리성 지수는 ${metrics.score}점입니다. ${metrics.decisionLabel}.`,
    reasons: [
      `월 기본 여유금(${metrics.baseSurplus.toLocaleString()}원) 대비 구매 금액(${input.purchaseAmount.toLocaleString()}원)의 비중을 고려한 결과입니다.`,
      metrics.monthsNeeded > 0
        ? `지난달 지출 패턴 유지 시 약 ${metrics.monthsNeeded}개월 후 구매하시는 것이 재정적으로 안정적입니다.`
        : `현재 여유금 범위 내에서 구매가 가능하지만 목표 저축액을 계속 유지하는 것이 중요합니다.`
    ],
    motivation: '원하는 것을 무조건 참기보다, 재정적 목표를 보호하는 가장 지혜로운 타이밍을 선택해보세요!',
    alternatives: [
      {
        title: '중고/리퍼 제품 살펴보기',
        whySimilar: '원하는 성능과 만족감은 그대로 유지하면서 비용을 20~40% 절감할 수 있습니다.',
        estimatedPriceText: '판매처별 가격 변동',
        sourceTitle: '다나와 / 중고나라 / 당근',
        sourceUrl: 'https://www.danawa.com'
      },
      {
        title: '구독/단기 대여 서비스 이용',
        whySimilar: '초기 목돈 지출 없이 필요 기간 동안만 사용해보고 구매를 결정할 수 있습니다.',
        estimatedPriceText: '월 이용료 형태',
        sourceTitle: '빌리지 / 렌탈 플랫폼',
        sourceUrl: ''
      }
    ],
    contentLinks: [
      {
        title: '청년층을 위한 합리적 소비와 지출 예산 관리 가이드',
        source: '금융감독원 금융교육센터',
        url: 'https://www.fss.or.kr'
      }
    ]
  };

  const openai = getOpenAIClient();
  if (!openai) {
    console.warn('[BUY:OK] OPENAI_API_KEY가 설정되지 않아 폴백(Fallback) 메시지를 반환합니다.');
    return fallbackResponse;
  }

  const modelId = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  // AI에게 부여할 시스템 역할 및 엄격한 제약사항 (Instructions)
  const systemPrompt = `
너는 20대 청년 및 사회초년생의 합리적인 지출을 돕는 친절하고 전문적인 'BUY:OK AI 소비 코치'다.

[핵심 지시사항]
1. 사용자 소비의 목적과 필요성을 공감하며 해석한다.
2. 서버가 전달한 확정 계산 수치(점수: ${metrics.score}점, 여유금: ${metrics.baseSurplus}원, 대기필요: ${metrics.monthsNeeded}개월, 상태: "${metrics.decisionLabel}")를 절대 수정하거나 재계산하지 마라.
3. 절약을 무조건 강요하지 말고, 사용자의 목표 유형(${input.profileType})을 존중하며 목표를 지키는 대안을 제시하라.
4. 금융자문가처럼 행동하거나 주식/투인/대출/신용 상품을 추천하지 마라.
5. 오직 아래 규정된 JSON 객체 형식으로만 응답하라. 마크다운 태그(\`\`\`json 등) 없이 순수 JSON 텍스트만 출력하라.

[응답 JSON 스키마]
{
  "aiSummary": "1~2문장의 핵심 피드백 요약",
  "reasons": [
    "결과의 이유 1 (수치 기반)",
    "결과의 이유 2 (목표 보호 관점)"
  ],
  "motivation": "목표를 응원하는 따뜻하고 현실적인 동기부여 문구 1문장",
  "alternatives": [
    {
      "title": "대안 명칭 (예: 리퍼몰 활용, 이전 세대 모델 고려 등)",
      "whySimilar": "왜 이 대안이 만족감을 줄 수 있는지 설명",
      "estimatedPriceText": "가격 정보 또는 절감 예상비율",
      "sourceTitle": "참고 출처 명칭",
      "sourceUrl": "출처 URL (확인 가능한 경우만, 없으면 빈값)"
    }
  ],
  "contentLinks": [
    {
      "title": "추천 영상/콘텐츠 제목",
      "source": "출처 기관/채널명",
      "url": "URL"
    }
  ]
};`;

  const userPrompt = `
[사용자 입력 정보]
- 목표 유형: ${input.profileType}
- 월 소득: ${input.monthlyIncome.toLocaleString()}원
- 지난달 지출: ${input.lastMonthExpense.toLocaleString()}원
- 이번달 목표 저축액: ${input.goalContribution.toLocaleString()}원
- 사고 싶은 물품: ${input.purchaseName} (${input.purchaseAmount.toLocaleString()}원)
- 구매하려는 이유: ${input.purchaseReason || '특별한 이유 미작성'}

[서버 확정 정량 계산 결과]
- 지출 합리성 점수: ${metrics.score} / 100점
- 월 기본 여유금: ${metrics.baseSurplus.toLocaleString()}원
- 구매 후 예상 잔여금: ${metrics.afterPurchase.toLocaleString()}원
- 권장 대기 기간: ${metrics.monthsNeeded}개월 후 (0이면 지금 가능)
- 추천 상태 라벨: ${metrics.decisionLabel}

위 데이터를 바탕으로 친절하고 도움이 되는 JSON 코칭 피드백을 작성해줘.`;

  try {
    const response = await openai.chat.completions.create({
      model: modelId,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.7,
      max_tokens: 1000
    });

    const contentText = response.choices[0]?.message?.content?.trim() || '';
    
    // JSON 마크다운 래핑 제거 정제
    const jsonString = contentText.replace(/^```json\s*/i, '').replace(/^```\s*/, '').replace(/\s*```$/, '');
    const parsedData = JSON.parse(jsonString);

    return {
      aiSummary: parsedData.aiSummary || fallbackResponse.aiSummary,
      reasons: Array.isArray(parsedData.reasons) && parsedData.reasons.length > 0 ? parsedData.reasons : fallbackResponse.reasons,
      motivation: parsedData.motivation || fallbackResponse.motivation,
      alternatives: Array.isArray(parsedData.alternatives) && parsedData.alternatives.length > 0 ? parsedData.alternatives : fallbackResponse.alternatives,
      contentLinks: Array.isArray(parsedData.contentLinks) && parsedData.contentLinks.length > 0 ? parsedData.contentLinks : fallbackResponse.contentLinks
    };
  } catch (error) {
    console.error('[BUY:OK] OpenAI API 호출 중 오류 발생:', error.message);
    // 외부 API 오류 시 Graceful Degradation 지원
    return fallbackResponse;
  }
}

module.exports = {
  generateAIAnalysis
};

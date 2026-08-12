/**
 * ====================================================================
 * BUY:OK AI 소비 의사결정 코치 - 백엔드 API 클라이언트 (public/js/api.js)
 * ====================================================================
 * 
 * 브라우저에서 서버 API(/api/analyze)로 비동기 HTTP 통신을 수행하며,
 * 로딩 타임아웃, 에러 메시지 캡처 및 Graceful Degradation 처리를 제공합니다.
 */

const ApiClient = {
  /**
   * 소비지수 분석 요청 (POST /api/analyze)
   * 
   * @param {Object} payload - 분석 요청 데이터
   * @returns {Promise<Object>} API 응답 객체
   */
  async requestAnalysis(payload) {
    const API_ENDPOINT = '/api/analyze';
    const TIMEOUT_MS = 20000; // 20초 타임아웃 제한

    // AbortController를 이용한 타임아웃 제어
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const response = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      const textResponse = await response.text();
      let data = {};

      if (textResponse && textResponse.trim()) {
        try {
          data = JSON.parse(textResponse);
        } catch (jsonErr) {
          throw new Error(`서버 응답 파싱 실패 (응답 데이터: ${textResponse.substring(0, 50)}...)`);
        }
      } else {
        throw new Error('서버로부터 응답 본문(JSON)이 전달되지 않았습니다.');
      }

      if (!response.ok || !data.ok) {
        throw new Error(data.message || '서버 분석 처리 중 오류가 발생했습니다.');
      }

      return data;

    } catch (err) {
      clearTimeout(timeoutId);

      if (err.name === 'AbortError') {
        throw new Error('요청 시간이 초과되었습니다. 네트워크 상태를 확인한 후 다시 시도해 주세요.');
      }
      
      console.error('[BUY:OK API Error]:', err.message);
      throw err;
    }
  },

  /**
   * 최근 분석 기록 조회 (GET /api/analyze?sessionId=xxx)
   * 새로고침 시 복원용
   */
  async fetchLatestAnalysis(sessionId) {
    if (!sessionId) return null;

    try {
      const response = await fetch(`/api/analyze?sessionId=${encodeURIComponent(sessionId)}`);
      if (!response.ok) return null;

      const textResponse = await response.text();
      if (!textResponse || !textResponse.trim()) return null;

      const data = JSON.parse(textResponse);
      return data.ok ? data : null;
    } catch (e) {
      console.warn('[BUY:OK] 최근 분석 복원 조회 실패:', e.message);
      return null;
    }
  }
};

/**
 * ====================================================================
 * BUY:OK AI 소비 의사결정 코치 - 메인 API 핸들러 (api/analyze.js)
 * ====================================================================
 * 
 * Vercel Serverless Function 및 순수 Node.js HTTP 서버와 완벽 호환되는 API 엔드포인트입니다.
 * 
 * 지원 기능:
 * 1. POST /api/analyze : 입력 데이터 검증 -> 정량 지수 계산 -> AI 피드백 생성 -> DB 저장 -> 결과 응답
 * 2. GET  /api/analyze?sessionId=xxx : 최근 소비 분석 결과 복원 조회
 */

// dotenv 설정 로드 (로컬 환경 지원)
require('dotenv').config();

const { validateAnalysisInput } = require('../lib/validation');
const { calculateFinancialMetrics } = require('../lib/scoring');
const { generateAIAnalysis } = require('../lib/openai');
const { saveAnalysisRecord, getLatestAnalysisBySessionId } = require('../lib/supabase');

/**
 * Express 및 순수 Node.js http.ServerResponse 객체 모두 호환되는 response 헬퍼 주입 함수
 */
function ensureExpressHelpers(res) {
  if (typeof res.status !== 'function') {
    res.status = function (code) {
      this.statusCode = code;
      return this;
    };
  }
  if (typeof res.json !== 'function') {
    res.json = function (data) {
      if (this.writableEnded) return;
      try {
        this.setHeader('Content-Type', 'application/json; charset=utf-8');
      } catch (e) {}
      this.writeHead(this.statusCode || 200);
      this.end(JSON.stringify(data));
    };
  }
}

module.exports = async function handler(req, res) {
  // Express 헬퍼(res.status / res.json) 안전 바인딩
  ensureExpressHelpers(res);

  // CORS 및 기본 응답 헤더 설정
  try {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  } catch (e) {}

  // Preflight OPTIONS 요청 처리
  if (req.method === 'OPTIONS') {
    return res.status(200).json({ ok: true });
  }

  // ------------------------------------------------------------------
  // 1. GET 요청 처리: 최근 분석 기록 조회 (새로고침 복원용)
  // ------------------------------------------------------------------
  if (req.method === 'GET') {
    let sessionId = req.query?.sessionId;
    if (!sessionId && req.url) {
      try {
        const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
        sessionId = parsedUrl.searchParams.get('sessionId');
      } catch (e) {
        sessionId = null;
      }
    }

    if (!sessionId) {
      return res.status(400).json({
        ok: false,
        code: 'INVALID_INPUT',
        message: 'sessionId 쿼리 파라미터가 필요합니다.'
      });
    }

    try {
      const { success, data, error } = await getLatestAnalysisBySessionId(sessionId);
      if (!success || !data) {
        return res.status(404).json({
          ok: false,
          code: 'NOT_FOUND',
          message: '최근 분석 기록이 없거나 조회에 실패했습니다.'
        });
      }

      return res.status(200).json({
        ok: true,
        analysisId: data.id,
        metrics: {
          score: data.score,
          baseSurplus: Number(data.base_surplus),
          afterPurchase: Number(data.after_purchase),
          monthsNeeded: data.months_needed,
          decisionLabel: data.decision_label
        },
        ai: {
          summary: data.ai_summary,
          reasons: data.ai_summary ? [data.ai_summary] : [],
          motivation: data.motivation?.text || ''
        },
        alternatives: data.alternatives || [],
        contentLinks: data.motivation?.links || []
      });
    } catch (getErr) {
      console.error('[BUY:OK] GET 처리 예외:', getErr.message);
      return res.status(500).json({
        ok: false,
        code: 'GET_ERROR',
        message: '최근 분석 데이터 복원 중 오류가 발생했습니다.'
      });
    }
  }

  // ------------------------------------------------------------------
  // 2. POST 요청 처리: 소비 분석 실행
  // ------------------------------------------------------------------
  if (req.method === 'POST') {
    try {
      // Body 파싱 (Vercel 및 기본 Node 호환)
      let bodyData = req.body;
      if (typeof bodyData === 'string') {
        try {
          bodyData = JSON.parse(bodyData);
        } catch (e) {
          bodyData = {};
        }
      }

      bodyData = bodyData || {};
      const sessionId = bodyData.sessionId || `anon-${Date.now()}`;

      // 2.1 입력 검증 (lib/validation.js)
      const validationResult = validateAnalysisInput(bodyData);
      if (!validationResult.isValid) {
        return res.status(400).json({
          ok: false,
          code: 'INVALID_INPUT',
          message: validationResult.error
        });
      }

      const sanitizedInput = validationResult.sanitizedData;

      // 2.2 결정론적 수치 및 지출 합리성 지수 계산 (lib/scoring.js)
      const metrics = calculateFinancialMetrics(sanitizedInput);

      // 2.3 OpenAI AI 피드백 및 대안 생성 (lib/openai.js)
      const aiResults = await generateAIAnalysis({
        input: sanitizedInput,
        metrics
      });

      // 2.4 Supabase DB 결과 저장 (lib/supabase.js)
      const dbResult = await saveAnalysisRecord({
        sessionId,
        input: sanitizedInput,
        metrics,
        ai: aiResults
      });

      // 2.5 최종 클라이언트 응답 전송 (docs/05_DATABASE_API.md 규격)
      return res.status(200).json({
        ok: true,
        analysisId: dbResult.data?.id || `temp-${Date.now()}`,
        dbSaved: dbResult.success,
        metrics: {
          score: metrics.score,
          baseSurplus: metrics.baseSurplus,
          afterPurchase: metrics.afterPurchase,
          monthsNeeded: metrics.monthsNeeded,
          decisionLabel: metrics.decisionLabel,
          decisionType: metrics.decisionType,
          recommendTimeline: metrics.recommendTimeline
        },
        ai: {
          summary: aiResults.aiSummary,
          reasons: aiResults.reasons,
          motivation: aiResults.motivation
        },
        alternatives: aiResults.alternatives,
        contentLinks: aiResults.contentLinks
      });

    } catch (err) {
      console.error('[BUY:OK] API 처리 중 서버 예외 발생:', err);
      return res.status(500).json({
        ok: false,
        code: 'INTERNAL_ERROR',
        message: '분석 처리 중 서버 내부 오류가 발생했습니다. 잠시 후 다시 시도해주세요.'
      });
    }
  }

  // POST 및 GET 이외 메서드 거부
  return res.status(405).json({
    ok: false,
    code: 'METHOD_NOT_ALLOWED',
    message: '허용되지 않은 HTTP 메서드입니다.'
  });
};

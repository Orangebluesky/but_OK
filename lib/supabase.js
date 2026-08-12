/**
 * ====================================================================
 * BUY:OK AI 소비 의사결정 코치 - Supabase 데이터베이스 연동 모듈 (lib/supabase.js)
 * ====================================================================
 * 
 * 역할:
 * - Supabase 데이터베이스 서비스와 연동하여 사용자의 소비 분석 결과 레코드를
 *   안전하게 저장(INSERT)하고, 익명 세션 ID 기반으로 최근 기록을 조회(SELECT)합니다.
 * 
 * 보안 규칙:
 * 1. SUPABASE_SERVICE_ROLE_KEY 또는 SUPABASE_URL은 서버 환경변수에서만 사용하며
 *    클라이언트로 절대 노출하지 않습니다.
 * 2. Supabase 연동에 실패하더라도 사용자는 웹에서 분석 결과를 계속 볼 수 있도록
 *    에러를 캡처하여 안전하게 처리합니다.
 */

const { createClient } = require('@supabase/supabase-js');

// 1. Supabase 서버 전용 클라이언트 생성 함수
function getSupabaseClient() {
  const supabaseUrl = process.env.SUPABASE_URL;
  // 서버 전용 서비스 역할 키 사용 (없으면 ANON 키로 대체 시도)
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey || supabaseUrl.includes('your-supabase-project')) {
    return null;
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false }
  });
}

/**
 * 신규 소비 분석 결과를 analyses 테이블에 저장합니다.
 * 
 * @param {Object} record - 저장할 분석 데이터 객체
 * @returns {Promise<{ success: boolean, data: Object | null, error: string | null }>}
 */
async function saveAnalysisRecord(record) {
  const supabase = getSupabaseClient();
  if (!supabase) {
    console.warn('[BUY:OK] Supabase 설정이 없어 DB 저장을 건너뜁니다.');
    return { success: false, data: null, error: 'DB_NOT_CONFIGURED' };
  }

  try {
    const { data, error } = await supabase
      .from('analyses')
      .insert([
        {
          session_id: record.sessionId,
          profile_type: record.input.profileType,
          monthly_income: record.input.monthlyIncome,
          last_month_expense: record.input.lastMonthExpense,
          goal_contribution: record.input.goalContribution,
          purchase_name: record.input.purchaseName,
          purchase_amount: record.input.purchaseAmount,
          purchase_reason: record.input.purchaseReason,
          score: record.metrics.score,
          base_surplus: record.metrics.baseSurplus,
          after_purchase: record.metrics.afterPurchase,
          months_needed: record.metrics.monthsNeeded,
          decision_label: record.metrics.decisionLabel,
          ai_summary: record.ai.aiSummary,
          alternatives: record.ai.alternatives,
          motivation: {
            text: record.ai.motivation,
            links: record.ai.contentLinks
          }
        }
      ])
      .select()
      .single();

    if (error) {
      console.error('[BUY:OK] Supabase INSERT 오류:', error.message);
      return { success: false, data: null, error: error.message };
    }

    return { success: true, data, error: null };
  } catch (err) {
    console.error('[BUY:OK] Supabase 통신 중 예외 발생:', err.message);
    return { success: false, data: null, error: err.message };
  }
}

/**
 * 익명 세션 ID를 기반으로 해당 사용자의 가장 최근 분석 1건을 조회합니다.
 * 
 * @param {string} sessionId - 브라우저 세션 ID
 * @returns {Promise<{ success: boolean, data: Object | null, error: string | null }>}
 */
async function getLatestAnalysisBySessionId(sessionId) {
  const supabase = getSupabaseClient();
  if (!supabase || !sessionId) {
    return { success: false, data: null, error: 'INVALID_SESSION_OR_DB_CONFIG' };
  }

  try {
    const { data, error } = await supabase
      .from('analyses')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error('[BUY:OK] Supabase SELECT 오류:', error.message);
      return { success: false, data: null, error: error.message };
    }

    return { success: true, data, error: null };
  } catch (err) {
    console.error('[BUY:OK] Supabase 최근 분석 조회 예외:', err.message);
    return { success: false, data: null, error: err.message };
  }
}

module.exports = {
  saveAnalysisRecord,
  getLatestAnalysisBySessionId
};

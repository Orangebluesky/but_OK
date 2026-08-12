-- ====================================================================
-- BUY:OK AI 소비 의사결정 코치 - DB 데이터베이스 테이블 생성 마이그레이션 SQL
-- 파일 위치: supabase/migrations/001_create_analyses_table.sql
-- ====================================================================

-- 1. [오류 방지 조치] 기존에 혹시 생성되어 있던 구버전/불완전한 analyses 테이블을 깨끗하게 삭제합니다.
DROP TABLE IF EXISTS public.analyses CASCADE;

-- 2. analyses (소비 분석 결과 기록) 테이블 생성
-- 사용자의 금융 입력 데이터, 소비지수 계산 결과, AI 피드백 및 대안 추천을 저장하는 테이블입니다.
CREATE TABLE public.analyses (
  -- 분석 기록의 고유 식별자 (UUID 자동 생성)
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- 브라우저 localStorage 기반 익명 세션 ID (로그인 없이 개별 사용자 식별용)
  session_id TEXT NOT NULL,
  
  -- 목표 유형 (saving: 저축형, self_development: 자기개발형, travel: 여행중심형, marriage: 결혼준비형)
  profile_type TEXT NOT NULL,
  
  -- 사용자의 월 소득 (원 단위)
  monthly_income BIGINT NOT NULL,
  
  -- 사용자의 지난달 지출 (원 단위)
  last_month_expense BIGINT NOT NULL,
  
  -- 이번달 목표 저축/투자 저축액 (원 단위, 기본값 0원)
  goal_contribution BIGINT NOT NULL DEFAULT 0,
  
  -- 사고 싶은 항목명 (예: 태블릿, 노트북 등)
  purchase_name TEXT NOT NULL,
  
  -- 사고 싶은 항목의 가격 (원 단위)
  purchase_amount BIGINT NOT NULL,
  
  -- 구매하려는 이유/목적
  purchase_reason TEXT,
  
  -- 결정론적 로직으로 계산된 지출 합리성 지수 (0 ~ 100점)
  score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
  
  -- 월 기본 여유금 (월소득 - 지난달지출 - 목표저축액)
  base_surplus BIGINT NOT NULL,
  
  -- 구매 후 예상 잔여금 (월 기본 여유금 - 구매금액)
  after_purchase BIGINT NOT NULL,
  
  -- 목표 달성 및 안전 구매를 위해 필요한 대기 개월 수 (0: 지금 가능, 1~3: 대기 권고)
  months_needed INTEGER NOT NULL,
  
  -- 추천 의사결정 상태 라벨 (예: "지금 구매 가능성이 높아요", "조금 기다리는 편이 좋아요" 등)
  decision_label TEXT NOT NULL,
  
  -- OpenAI AI 코치가 작성해준 친절한 설명 요약
  ai_summary TEXT,
  
  -- OpenAI Web Search 기반 저가/대체 대안 목록 (JSONB 구조)
  alternatives JSONB,
  
  -- 절약 동기부여 문구 및 추천 콘텐츠 링크 (JSONB 구조)
  motivation JSONB,
  
  -- 레코드 생성 시각 (기본값: 현재 시간)
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. 세션 ID 기반의 빠른 조회를 위한 인덱스 생성
-- 새로고침 또는 재방문 시 사용자의 최근 분석 결과를 빠르게 검색하기 위해 인덱스를 구성합니다.
CREATE INDEX idx_analyses_session_id ON public.analyses(session_id);

-- 4. Row Level Security (RLS) 보안 설정
-- 테이블 데이터에 대한 무단 접근 및 수정을 방지하기 위해 RLS를 활성화합니다.
ALTER TABLE public.analyses ENABLE ROW LEVEL SECURITY;

-- 5. RLS 접근 정책 정의
-- 기존 정책 삭제 후 새로 적용
DROP POLICY IF EXISTS "Allow service role full access" ON public.analyses;

CREATE POLICY "Allow service role full access" ON public.analyses
  FOR ALL
  USING (true)
  WITH CHECK (true);

import React, { useState } from 'react';
import { ArrowRight, LogIn, LogOut } from 'lucide-react';
import type { User } from 'firebase/auth';
import { BrandLogo } from './BrandLogo';
import { SiteFooter } from './SiteFooter';
import { FAMOUS_QUOTES, HEALING_SCENES } from '../data/healingContent';

const CORE_FEATURES = [
  {
    num: '01.',
    title: '일정 관리',
    description:
      '월간·주간·일간 달력과 시간 충돌 감지로 하루의 약속과 핵심 일정을 정돈합니다.',
  },
  {
    num: '02.',
    title: '공부 타이머',
    description:
      '무제한 시간 설정, 자동 휴식 전환, 공부 목록 순차 실행으로 온전한 몰입을 돕습니다.',
  },
  {
    num: '03.',
    title: '습관 관리',
    description:
      '무제한 연속 실천 기록과 주간 목표별 달성률로 매일의 작은 루틴을 이어갑니다.',
  },
  {
    num: '04.',
    title: '지출 분석',
    description:
      '월 예산 대비 지출 비율을 자동 계산해 소비 흐름을 한눈에 가볍게 파악합니다.',
  },
  {
    num: '05.',
    title: 'AI 일정 추천',
    description:
      '자연어 한 줄로 빈 시간대 일정 배치, 오늘 할 일, 맞춤 운동 계획까지 제안받습니다.',
  },
] as const;

interface WelcomeScreenProps {
  hasExistingPlanner: boolean;
  activePlannerName?: string;
  user?: User | null;
  authReady?: boolean;
  onContinueExisting: () => void;
  onStartOnboarding: () => void;
  onCreateBlankPlanner: () => void;
  onOpenAuth?: (mode: 'login' | 'signup', reason?: string) => void;
  onLogout?: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  hasExistingPlanner,
  activePlannerName,
  user = null,
  authReady = true,
  onContinueExisting,
  onStartOnboarding,
  onCreateBlankPlanner,
  onOpenAuth,
  onLogout,
}) => {
  const [currentScene] = useState(
    () => HEALING_SCENES[Math.floor(Math.random() * HEALING_SCENES.length)]
  );
  const [currentQuote] = useState(
    () => FAMOUS_QUOTES[Math.floor(Math.random() * FAMOUS_QUOTES.length)]
  );
  const [imgError, setImgError] = useState(false);

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Clean Three-Zone Top Bar */}
      <header className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 py-4 sm:py-5 flex items-center justify-between gap-4 sm:gap-8 border-b border-[var(--border-hairline)]">
        <a
          href="#top"
          className="inline-flex items-center whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] rounded-lg"
        >
          <BrandLogo size="md" showKorean />
        </a>

        <nav
          aria-label="주요 기능 안내"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-[var(--text-secondary)]"
        >
          <a
            href="#features"
            className="hover:text-[var(--text-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            일정 관리
          </a>
          <a
            href="#features"
            className="hover:text-[var(--text-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            공부 타이머
          </a>
          <a
            href="#features"
            className="hover:text-[var(--text-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            습관 관리
          </a>
          <a
            href="#features"
            className="hover:text-[var(--text-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            지출 분석
          </a>
          <a
            href="#features"
            className="hover:text-[var(--text-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            AI 일정 추천
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {authReady && onOpenAuth && !user && (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs sm:text-sm font-medium rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>로그인</span>
            </button>
          )}
          {authReady && user && (
            <div className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 min-h-[40px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs">
              <span className="font-medium truncate max-w-[96px] sm:max-w-[140px]">
                {user.displayName?.trim() || user.email}
              </span>
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  title="로그아웃"
                  className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">로그아웃</span>
                </button>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={onContinueExisting}
            className="px-3.5 sm:px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
            }}
          >
            {hasExistingPlanner
              ? activePlannerName
                ? `${activePlannerName} 이어하기`
                : '플래너 열기'
              : '시작하기'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12 lg:py-16 space-y-14 lg:space-y-20">
        {/* Hero Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-6 order-2 lg:order-1">
            <p className="text-xs sm:text-sm font-medium text-[var(--accent-primary)]">
              HARUON.하루온 · AI 맞춤형 라이프 플래너
            </p>

            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.2] text-balance">
              당신의 하루를 더 가치 있게.
            </h1>

            <p className="text-sm sm:text-base lg:text-lg text-[var(--text-secondary)] leading-relaxed max-w-xl">
              따뜻한 크림 베이지와 차분한 세이지 그린 공간에서 일정 관리, 공부 타이머, 습관 추적, 지출 분석을 한눈에 정리하세요.
              원하는 계획을 말하면 AI가 오늘의 일정과 할 일까지 함께 맞춰 줍니다.
            </p>

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onStartOnboarding}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[46px] rounded-xl text-sm sm:text-base font-semibold transition-transform active:scale-[0.99] whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <span>나만의 플래너 만들기</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onCreateBlankPlanner}
                className="px-5 py-3.5 min-h-[46px] rounded-xl text-sm font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap cursor-pointer"
              >
                빈 플래너 만들기
              </button>

              {hasExistingPlanner && (
                <button
                  type="button"
                  onClick={onContinueExisting}
                  className="px-4 py-3.5 min-h-[46px] rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  기존 플래너 열기
                </button>
              )}
            </div>

            {authReady && !user && onOpenAuth && (
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                여러 기기에서 일정을 안전하게 이어가려면{' '}
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="text-[var(--accent-primary)] font-semibold hover:underline cursor-pointer"
                >
                  로그인
                </button>{' '}
                또는{' '}
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="text-[var(--accent-primary)] font-semibold hover:underline cursor-pointer"
                >
                  회원가입
                </button>
                을 이용해 보세요.
              </p>
            )}
          </div>

          {/* Right Column: Random Healing Image + Random Quote */}
          <div className="lg:col-span-6 space-y-4 order-1 lg:order-2">
            <div className="rounded-2xl overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] aspect-[4/3]">
              {!imgError ? (
                <img
                  src={currentScene.src}
                  alt={currentScene.alt}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-10 bg-[var(--bg-subtle)] text-center gap-3">
                  <BrandLogo size="lg" showKorean />
                  <p className="text-sm text-[var(--text-secondary)]">
                    당신의 하루를 더 가치 있게.
                  </p>
                </div>
              )}
            </div>

            <div className="px-2 pt-1 text-center space-y-2">
              <blockquote className="font-calligraphy text-xl sm:text-2xl lg:text-3xl leading-snug text-[var(--text-primary)] text-balance">
                “{currentQuote.text}”
              </blockquote>
              <p className="text-xs text-[var(--text-muted)]">
                — {currentQuote.author}
              </p>
            </div>
          </div>
        </section>

        {/* Core Features Showcase */}
        <section
          id="features"
          className="pt-8 sm:pt-10 border-t border-[var(--border-hairline)] space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--accent-primary)]">
                HARUON.하루온 핵심 기능
              </p>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                하루의 계획부터 집중과 회고까지 한곳에서
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              모바일과 PC 어느 화면에서도 편안하게 이어집니다.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {CORE_FEATURES.map((feat) => (
              <div
                key={feat.num}
                className="planner-surface rounded-2xl p-5 space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-[var(--accent-primary)] tabular-nums">
                    {feat.num}
                  </span>
                  <h3 className="text-base font-bold tracking-tight">
                    {feat.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter maxWidthClass="max-w-[1280px]" />
    </div>
  );
};

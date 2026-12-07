import {
  AccentId,
  BuiltinWidgetId,
  FontChoice,
  PlannerState,
  ThemeId,
} from '../types/planner';

export const THEME_OPTIONS: Array<{
  id: ThemeId;
  label: string;
  description: string;
  swatchBg: string;
  swatchSurface: string;
  isDark?: boolean;
}> = [
  {
    id: 'cream',
    label: '크림 베이지',
    description: '따뜻하고 차분한 크림 베이지 바탕',
    swatchBg: '#F9F5EC',
    swatchSurface: '#FFFDF8',
  },
  {
    id: 'white',
    label: '화이트',
    description: '깔끔하고 선명한 기본 화이트',
    swatchBg: '#F8F9FA',
    swatchSurface: '#FFFFFF',
  },
  {
    id: 'sage',
    label: '세이지 그린',
    description: '눈이 편안한 은은한 세이지 그린',
    swatchBg: '#F1F5F1',
    swatchSurface: '#FBFDFB',
  },
  {
    id: 'lavender',
    label: '연한 라벤더',
    description: '부드럽고 고요한 보랏빛',
    swatchBg: '#F6F4FA',
    swatchSurface: '#FDFCFF',
  },
  {
    id: 'pastel',
    label: '파스텔',
    description: '은은한 블러시 파스텔 톤',
    swatchBg: '#FDF6F5',
    swatchSurface: '#FFFFFF',
  },
  {
    id: 'monotone',
    label: '모노톤',
    description: '절제된 무채색 미니멀리즘',
    swatchBg: '#F4F4F5',
    swatchSurface: '#FFFFFF',
  },
  {
    id: 'dark',
    label: '다크 모드',
    description: '밤에도 눈부시지 않은 어두운 화면',
    swatchBg: '#121417',
    swatchSurface: '#1A1D22',
    isDark: true,
  },
];

export const ACCENT_OPTIONS: Array<{
  id: AccentId;
  label: string;
  primary: string;
  soft: string;
  contrast: string;
  darkPrimary: string;
  darkSoft: string;
  darkContrast: string;
}> = [
  {
    id: 'sage',
    label: '세이지 그린',
    primary: '#52735F',
    soft: '#E5EFE8',
    contrast: '#FFFFFF',
    darkPrimary: '#8EB49B',
    darkSoft: 'rgba(142, 180, 155, 0.2)',
    darkContrast: '#121417',
  },
  {
    id: 'lavender',
    label: '소프트 라벤더',
    primary: '#6E5FA8',
    soft: '#EDEAF7',
    contrast: '#FFFFFF',
    darkPrimary: '#A799DC',
    darkSoft: 'rgba(167, 153, 220, 0.2)',
    darkContrast: '#121417',
  },
  {
    id: 'charcoal',
    label: '딥 차콜',
    primary: '#2A2F36',
    soft: '#EAECEF',
    contrast: '#FFFFFF',
    darkPrimary: '#D1D6DD',
    darkSoft: 'rgba(209, 214, 221, 0.16)',
    darkContrast: '#121417',
  },
  {
    id: 'ocean',
    label: '오션 블루',
    primary: '#3B6E8C',
    soft: '#E6EFF4',
    contrast: '#FFFFFF',
    darkPrimary: '#7CB3D4',
    darkSoft: 'rgba(124, 179, 212, 0.2)',
    darkContrast: '#121417',
  },
  {
    id: 'coral',
    label: '웜 테라코타',
    primary: '#B5634D',
    soft: '#F5EAE7',
    contrast: '#FFFFFF',
    darkPrimary: '#DE8C75',
    darkSoft: 'rgba(222, 140, 117, 0.2)',
    darkContrast: '#121417',
  },
  {
    id: 'forest',
    label: '포레스트',
    primary: '#2E5A44',
    soft: '#E3ECE7',
    contrast: '#FFFFFF',
    darkPrimary: '#77B291',
    darkSoft: 'rgba(119, 178, 145, 0.2)',
    darkContrast: '#121417',
  },
];

export const FONT_OPTIONS: Array<{
  id: FontChoice;
  label: string;
  description: string;
  sample: string;
  className: string;
}> = [
  {
    id: 'sans',
    label: '깔끔한 고딕',
    description: '기본 Noto Sans KR · 또렷한 가독성',
    sample: '오늘의 일정과 목표 09:30',
    className: 'font-planner-sans',
  },
  {
    id: 'rounded',
    label: '부드러운 둥근체',
    description: 'Gowun Dodum · 온화한 일상 감성',
    sample: '따뜻한 하루를 천천히 기록해요',
    className: 'font-planner-rounded',
  },
  {
    id: 'serif',
    label: '차분한 명조체',
    description: 'Noto Serif KR · 정돈된 사유',
    sample: '차분하게 정리하는 하루의 조각들',
    className: 'font-planner-serif',
  },
  {
    id: 'mono',
    label: '정갈한 모노체',
    description: 'JetBrains Mono · 시간표·숫자 정렬',
    sample: '09:30 - 11:00 Deep Focus',
    className: 'font-planner-mono',
  },
  {
    id: 'handwriting',
    label: '손글씨 다이어리체',
    description: 'Gaegu · 포근한 다이어리 손글씨 (OFL)',
    sample: '오늘 나에게 주는 다정한 메모 한 줄',
    className: 'font-planner-handwriting',
  },
  {
    id: 'essay',
    label: '고운 바탕 에세이체',
    description: 'Gowun Batang · 서정적인 책·회고 느낌 (OFL)',
    sample: '작은 실천이 모여 하루가 빛납니다',
    className: 'font-planner-essay',
  },
  {
    id: 'retro',
    label: '레트로 도트체',
    description: 'Galmuri11 · 깔끔한 픽셀 디지털 감성 (OFL)',
    sample: 'HARUON 2026 · FOCUS 100%',
    className: 'font-planner-retro',
  },
];

export const BUILTIN_WIDGET_META: Record<
  BuiltinWidgetId,
  { label: string; description: string; defaultSize: 'compact' | 'wide' }
> = {
  calendar: {
    label: '달력 및 일정 관리',
    description: '월간·주간·일간 일정 확인과 시간 충돌 감지',
    defaultSize: 'wide',
  },
  one_thing: {
    label: '오늘의 원씽 (핵심 1가지)',
    description: '오늘 반드시 끝낼 가장 중요한 목표 1가지를 집중 관리',
    defaultSize: 'compact',
  },
  todos: {
    label: '할 일 목록',
    description: '중요도, 마감일, 미완료 이동 기능 지원',
    defaultSize: 'compact',
  },
  dday: {
    label: '시험 및 기념일 D-day',
    description: '남은 날짜 자동 계산 및 다가오는 일정 표시',
    defaultSize: 'compact',
  },
  habits: {
    label: '습관 트래커',
    description: '연속 실천 일수와 주간 실천율 확인',
    defaultSize: 'compact',
  },
  focus: {
    label: '공부 및 업무 시간 관리',
    description: '집중 타이머, 조용한 집중 모드 및 실제 시간 기록',
    defaultSize: 'compact',
  },
  daily_checkin: {
    label: '기분·컨디션 & 한 줄 회고',
    description: '하루의 컨디션과 짧은 회고를 날짜별로 차곡차곡 기록',
    defaultSize: 'compact',
  },
  activity_summary: {
    label: '주간·월간 실천 및 집중 요약',
    description: '실제 할 일·습관·원씽·집중 시간 기록을 기간별로 요약',
    defaultSize: 'wide',
  },
  expenses: {
    label: '수입 및 지출 관리',
    description: '카테고리별 지출 기록과 월 예산 비교',
    defaultSize: 'compact',
  },
  notes: {
    label: '메모와 아이디어 기록',
    description: '날짜 연결 빠른 메모 및 키워드 검색',
    defaultSize: 'compact',
  },
  routines: {
    label: '운동 및 개인 루틴',
    description: '아침·저녁·운동 루틴 체크리스트',
    defaultSize: 'compact',
  },
  checklists: {
    label: '준비물 및 장보기 목록',
    description: '외출 준비물과 장보기 품목 관리',
    defaultSize: 'compact',
  },
  ai_recommend: {
    label: 'AI 일정 추천',
    description: '일정 충돌, 바쁜 시간대, 업무량을 분석해 제안',
    defaultSize: 'wide',
  },
  ai_workout: {
    label: 'AI 운동 코치',
    description: '초보자 맞춤 스트레칭·걷기·요가·맨몸 운동 및 주간 기록',
    defaultSize: 'wide',
  },
};

export function createInitialPlannerState(_todayOverride?: string): PlannerState {
  return {
    version: 3,
    stage: 'welcome',
    profile: {
      ageGroup: '20대',
      gender: '선택 안 함',
      lifestyle: '직장인',
      purposes: ['업무', '자기계발', '생활 관리'],
      busyHours: ['09:00-12:00', '14:00-18:00'],
      weeklyGoal: '',
      workoutCoach: {
        experience: 'beginner_zero',
        goal: '기초 체력 다지기',
        intensity: 'gentle',
        preferredCategory: '전체',
      },
    },
    design: {
      theme: 'cream',
      accent: 'sage',
      font: 'sans',
      defaultView: 'month',
      layout: 'simple',
      weekStart: 'sunday',
      timeFormat: '24h',
    },
    notifications: {
      conflictAlert: true,
      deadlineAlert: true,
      dailySummary: true,
      summaryTime: '08:30',
    },
    categoryColors: {
      업무: '#4F7760',
      학업: '#3B6E8C',
      운동: '#B5634D',
      생활: '#6E5FA8',
      약속: '#8A6D3B',
    },
    monthlyBudget: 0,
    widgets: [
      { id: 'one_thing', type: 'builtin', visible: true, size: 'compact' },
      { id: 'todos', type: 'builtin', visible: true, size: 'compact' },
      { id: 'daily_checkin', type: 'builtin', visible: true, size: 'compact' },
      { id: 'dday', type: 'builtin', visible: true, size: 'compact' },
      { id: 'habits', type: 'builtin', visible: true, size: 'compact' },
      { id: 'focus', type: 'builtin', visible: true, size: 'compact' },
      { id: 'expenses', type: 'builtin', visible: true, size: 'compact' },
      { id: 'notes', type: 'builtin', visible: true, size: 'compact' },
      { id: 'activity_summary', type: 'builtin', visible: true, size: 'wide' },
      { id: 'ai_workout', type: 'builtin', visible: true, size: 'wide' },
      { id: 'routines', type: 'builtin', visible: false, size: 'compact' },
      { id: 'checklists', type: 'builtin', visible: false, size: 'compact' },
      { id: 'ai_recommend', type: 'builtin', visible: true, size: 'wide' },
    ],
    customWidgets: [],
    schedules: [],
    todos: [],
    habits: [],
    ddays: [],
    focusEntries: [],
    expenses: [],
    notes: [],
    routines: [],
    checklists: [],
    oneThings: [],
    dailyCheckins: [],
  };
}

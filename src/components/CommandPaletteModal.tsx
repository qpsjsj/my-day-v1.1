import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CheckSquare,
  CornerDownLeft,
  Flag,
  LayoutGrid,
  Maximize2,
  Moon,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  StickyNote,
  Target,
  X,
} from 'lucide-react';
import { AppTab, PlannerState, ScheduleEvent } from '../types/planner';
import { formatKoreanMonthDay } from '../utils/dateKst';

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: PlannerState;
  selectedDate: string;
  onJumpToDateAndTab: (dateYmd: string, tab?: AppTab) => void;
  onEditSchedule: (event: ScheduleEvent) => void;
  onNavigateTab: (tab: AppTab) => void;
  onOpenNewSchedule: (dateYmd: string) => void;
  onOpenQuietFocus: () => void;
  onToggleDarkTheme: () => void;
}

interface PaletteItem {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  keywords: string;
  icon: React.ReactNode;
  run: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  state,
  selectedDate,
  onJumpToDateAndTab,
  onEditSchedule,
  onNavigateTab,
  onOpenNewSchedule,
  onOpenQuietFocus,
  onToggleDarkTheme,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const allItems = useMemo<PaletteItem[]>(() => {
    const actions: PaletteItem[] = [
      {
        id: 'act-new-schedule',
        category: '빠른 실행',
        title: '새 일정 추가하기',
        subtitle: `${formatKoreanMonthDay(selectedDate)} 날짜로 일정 모달 열기`,
        keywords: '새 일정 추가 schedule event',
        icon: <Plus className="w-4 h-4 text-[var(--accent-primary)]" />,
        run: () => onOpenNewSchedule(selectedDate),
      },
      {
        id: 'act-quiet-focus',
        category: '빠른 실행',
        title: '조용한 집중 모드 열기',
        subtitle: '방해 없이 몰입하는 전체 화면 타이머 시작',
        keywords: '집중 타이머 조용한 집중 모드 focus quiet',
        icon: <Maximize2 className="w-4 h-4 text-[var(--accent-primary)]" />,
        run: () => onOpenQuietFocus(),
      },
      {
        id: 'act-theme-toggle',
        category: '빠른 실행',
        title:
          state.design.theme === 'dark'
            ? '라이트 모드(크림 베이지)로 전환'
            : '다크 모드로 전환',
        subtitle: '화면 테마 즉시 변경',
        keywords: '다크 모드 라이트 테마 theme dark cream',
        icon: <Moon className="w-4 h-4 text-[var(--accent-primary)]" />,
        run: () => onToggleDarkTheme(),
      },
      {
        id: 'act-tab-dashboard',
        category: '화면 이동',
        title: '대시보드 보기',
        subtitle: '오늘 요약, 달력, 맞춤 위젯 한눈에 보기',
        keywords: '대시보드 홈 메인 dashboard',
        icon: <LayoutGrid className="w-4 h-4" />,
        run: () => onNavigateTab('dashboard'),
      },
      {
        id: 'act-tab-calendar',
        category: '화면 이동',
        title: '달력 화면으로 이동',
        subtitle: '월간 · 주간 · 일간 달력 크게 보기',
        keywords: '달력 캘린더 calendar',
        icon: <CalendarDays className="w-4 h-4" />,
        run: () => onNavigateTab('calendar'),
      },
      {
        id: 'act-tab-widgets',
        category: '화면 이동',
        title: '생활 위젯 모음으로 이동',
        subtitle: '모든 기본 위젯과 사용자 정의 위젯 관리',
        keywords: '위젯 생활 습관 지출 메모 widgets',
        icon: <SlidersHorizontal className="w-4 h-4" />,
        run: () => onNavigateTab('widgets'),
      },
      {
        id: 'act-tab-settings',
        category: '화면 이동',
        title: '커스터마이징 설정으로 이동',
        subtitle: '테마 · 색상 · 글꼴 · 위젯 순서 실시간 미리보기',
        keywords: '설정 커스터마이징 테마 글꼴 색 settings',
        icon: <Settings className="w-4 h-4" />,
        run: () => onNavigateTab('settings'),
      },
    ];

    const scheduleItems: PaletteItem[] = state.schedules.map((ev) => ({
      id: `sch-${ev.id}`,
      category: '일정',
      title: ev.title,
      subtitle: `${formatKoreanMonthDay(ev.date)} ${ev.startTime} · ${ev.category}`,
      keywords: `${ev.title} ${ev.category} ${ev.memo} ${ev.date}`,
      icon: <CalendarDays className="w-4 h-4 text-[var(--accent-primary)]" />,
      run: () => {
        onJumpToDateAndTab(ev.date, 'dashboard');
        onEditSchedule(ev);
      },
    }));

    const todoItems: PaletteItem[] = state.todos.map((t) => ({
      id: `todo-${t.id}`,
      category: '할 일',
      title: t.title,
      subtitle: `${formatKoreanMonthDay(t.dueDate)} · ${t.completed ? '완료' : '진행 중'}`,
      keywords: `${t.title} ${t.category} ${t.dueDate}`,
      icon: <CheckSquare className="w-4 h-4 text-[var(--accent-primary)]" />,
      run: () => onJumpToDateAndTab(t.dueDate, 'dashboard'),
    }));

    const ddayItems: PaletteItem[] = state.ddays.map((d) => ({
      id: `dday-${d.id}`,
      category: '시험·기념일',
      title: d.title,
      subtitle: `${formatKoreanMonthDay(d.targetDate)} · ${d.category}`,
      keywords: `${d.title} ${d.category} ${d.targetDate}`,
      icon: <Flag className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
      run: () => onJumpToDateAndTab(d.targetDate, 'dashboard'),
    }));

    const noteItems: PaletteItem[] = state.notes.map((n) => ({
      id: `note-${n.id}`,
      category: '메모',
      title: n.title || n.content.slice(0, 32),
      subtitle: `${formatKoreanMonthDay(n.date)} · ${n.content.slice(0, 48)}`,
      keywords: `${n.title} ${n.content} ${n.date}`,
      icon: <StickyNote className="w-4 h-4" />,
      run: () => onJumpToDateAndTab(n.date, 'widgets'),
    }));

    const oneThingItems: PaletteItem[] = (state.oneThings ?? []).map((o) => ({
      id: `one-${o.id}`,
      category: '오늘의 원씽',
      title: o.title,
      subtitle: `${formatKoreanMonthDay(o.date)} · ${o.completed ? '완료' : '집중 중'}`,
      keywords: `${o.title} ${o.note ?? ''} ${o.date}`,
      icon: <Target className="w-4 h-4 text-[var(--accent-primary)]" />,
      run: () => onJumpToDateAndTab(o.date, 'dashboard'),
    }));

    return [
      ...actions,
      ...oneThingItems,
      ...scheduleItems,
      ...todoItems,
      ...ddayItems,
      ...noteItems,
    ];
  }, [
    state.schedules,
    state.todos,
    state.ddays,
    state.notes,
    state.oneThings,
    state.design.theme,
    selectedDate,
    onOpenNewSchedule,
    onOpenQuietFocus,
    onToggleDarkTheme,
    onNavigateTab,
    onJumpToDateAndTab,
    onEditSchedule,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 14);
    return allItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.keywords.toLowerCase().includes(q)
      )
      .slice(0, 18);
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filtered.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length > 0) {
        setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
      }
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].run();
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="빠른 검색 및 명령 팔레트"
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-start justify-center p-4 sm:pt-20"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl planner-surface rounded-2xl border border-[var(--border-hairline)] shadow-xl overflow-hidden">
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-hairline)]">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="일정, 할 일, 메모, 원씽 검색 또는 빠른 명령 실행..."
            aria-label="검색어 또는 명령 입력"
            className="flex-1 min-w-0 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="검색 닫기"
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] text-center py-8">
              &lsquo;{query}&rsquo;와 일치하는 일정, 할 일, 메모 또는 명령이 없습니다.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    active ? 'bg-[var(--bg-subtle)]' : 'hover:bg-[var(--bg-canvas)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="shrink-0 text-[var(--text-secondary)]">
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold truncate text-[var(--text-primary)]">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        {item.category} · {item.subtitle}
                      </p>
                    </div>
                  </div>
                  {active && (
                    <CornerDownLeft className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span>↑↓ 이동 · Enter 실행 · Esc 닫기</span>
          <span className="tabular-nums">Cmd / Ctrl + K</span>
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { Award, Check, Flame, Pencil, Plus, Trash2 } from 'lucide-react';
import { HabitItem, WeekStartDay } from '../../types/planner';
import {
  addDaysYmd,
  diffDaysYmd,
  getDayOfWeek,
  getWeekDates,
  isValidYmd,
} from '../../utils/dateKst';

interface HabitWidgetProps {
  todayKst: string;
  weekStart?: WeekStartDay;
  habits: HabitItem[];
  onAddHabit: (habit: HabitItem) => void;
  onUpdateHabit: (habit: HabitItem) => void;
  onToggleHabitDate: (id: string, dateYmd: string) => void;
  onDeleteHabit: (id: string) => void;
}

const SHORT_DOW_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

export function calcCurrentStreak(completedDates: string[], todayKst: string): number {
  const validSet = new Set(completedDates.filter((d) => isValidYmd(d) && d <= todayKst));
  if (validSet.size === 0) return 0;
  let cursor = validSet.has(todayKst) ? todayKst : addDaysYmd(todayKst, -1);
  let streak = 0;
  while (validSet.has(cursor)) {
    streak += 1;
    cursor = addDaysYmd(cursor, -1);
  }
  return streak;
}

export function calcBestStreak(completedDates: string[]): number {
  const sortedUnique = Array.from(
    new Set(completedDates.filter((d) => isValidYmd(d)))
  ).sort();
  if (sortedUnique.length === 0) return 0;

  let best = 1;
  let current = 1;
  for (let i = 1; i < sortedUnique.length; i++) {
    if (diffDaysYmd(sortedUnique[i], sortedUnique[i - 1]) === 1) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 1;
    }
  }
  return best;
}

export function calcHabitWeeklyStats(
  habit: HabitItem,
  weekDates: string[]
): {
  weekDoneCount: number;
  target: number;
  individualRate: number;
  effectiveDone: number;
} {
  const dateSet = new Set(habit.completedDates.filter((d) => isValidYmd(d)));
  const weekDoneCount = weekDates.filter((d) => dateSet.has(d)).length;
  const target = Math.max(1, Math.min(7, Number(habit.targetPerWeek) || 1));
  const individualRate = Math.min(100, Math.round((weekDoneCount / target) * 100));
  const effectiveDone = Math.min(weekDoneCount, target);
  return {
    weekDoneCount,
    target,
    individualRate,
    effectiveDone,
  };
}

export const HabitWidget: React.FC<HabitWidgetProps> = ({
  todayKst,
  weekStart = 'sunday',
  habits,
  onAddHabit,
  onUpdateHabit,
  onToggleHabitDate,
  onDeleteHabit,
}) => {
  const [title, setTitle] = useState('');
  const [targetPerWeek, setTargetPerWeek] = useState(7);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editTarget, setEditTarget] = useState(7);

  const weekDates = useMemo(
    () => getWeekDates(todayKst, weekStart),
    [todayKst, weekStart]
  );

  const overallStats = useMemo(() => {
    if (habits.length === 0) {
      return {
        totalCompletions: 0,
        totalTarget: 0,
        overallRate: null as number | null,
        maxBestStreak: 0,
      };
    }

    let totalCompletions = 0;
    let totalEffective = 0;
    let totalTarget = 0;
    let maxBestStreak = 0;

    for (const habit of habits) {
      const stats = calcHabitWeeklyStats(habit, weekDates);
      totalCompletions += stats.weekDoneCount;
      totalEffective += stats.effectiveDone;
      totalTarget += stats.target;

      const best = calcBestStreak(habit.completedDates);
      if (best > maxBestStreak) maxBestStreak = best;
    }

    const overallRate =
      totalTarget > 0 ? Math.min(100, Math.round((totalEffective / totalTarget) * 100)) : 0;

    return {
      totalCompletions,
      totalTarget,
      overallRate,
      maxBestStreak,
    };
  }, [habits, weekDates]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAddHabit({
      id: `hab-${Date.now()}`,
      title: trimmed,
      completedDates: [],
      targetPerWeek: Math.min(7, Math.max(1, targetPerWeek)),
    });
    setTitle('');
  };

  const startEdit = (habit: HabitItem) => {
    setEditingId(habit.id);
    setEditTitle(habit.title);
    setEditTarget(habit.targetPerWeek);
  };

  const handleSaveEdit = (e: React.FormEvent, habit: HabitItem) => {
    e.preventDefault();
    const trimmed = editTitle.trim();
    if (!trimmed) return;
    onUpdateHabit({
      ...habit,
      title: trimmed,
      targetPerWeek: Math.min(7, Math.max(1, Number(editTarget) || 7)),
    });
    setEditingId(null);
  };

  return (
    <div className="planner-surface rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold">습관 트래커</h3>
            <span className="px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[11px] font-bold text-[var(--accent-primary)] tabular-nums">
              전체 달성률{' '}
              {overallStats.overallRate === null ? '—' : `${overallStats.overallRate}%`}
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
            {habits.length === 0
              ? '오늘 실천한 습관을 등록하고 주간 달성률과 연속 기록을 쌓아보세요.'
              : `이번 주 총 완료 ${overallStats.totalCompletions}회 / 목표 ${overallStats.totalTarget}회 · 최고 연속 ${overallStats.maxBestStreak}일`}
          </p>
        </div>
      </div>

      {/* Overall Weekly Progress Bar */}
      {habits.length > 0 && (
        <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <span className="font-semibold text-[var(--text-secondary)]">
              주간 전체 진행 (습관별 완료 합산 {overallStats.totalCompletions}회)
            </span>
            <span className="font-bold text-[var(--accent-primary)]">
              {overallStats.overallRate}%
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${overallStats.overallRate ?? 0}%`,
                backgroundColor: 'var(--accent-primary)',
              }}
            />
          </div>
        </div>
      )}

      <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="실천할 습관 (예: 물 1L, 영단어 20개)"
          className="flex-1 min-w-[160px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
        />
        <select
          value={targetPerWeek}
          onChange={(e) => setTargetPerWeek(Number(e.target.value))}
          aria-label="주간 목표 횟수"
          className="px-2.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs tabular-nums"
        >
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <option key={n} value={n}>
              주 {n}회 목표
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={!title.trim()}
          className="px-3 py-2 rounded-xl text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0 inline-flex items-center gap-1"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--accent-contrast)',
          }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>등록</span>
        </button>
      </form>

      <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
        {habits.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] py-6 text-center">
            등록된 습관이 없습니다.
          </p>
        ) : (
          habits.map((habit) => {
            const doneToday = habit.completedDates.includes(todayKst);
            const currentStreak = calcCurrentStreak(habit.completedDates, todayKst);
            const bestStreak = calcBestStreak(habit.completedDates);
            const { weekDoneCount, target, individualRate } = calcHabitWeeklyStats(
              habit,
              weekDates
            );

            if (editingId === habit.id) {
              return (
                <form
                  key={habit.id}
                  onSubmit={(e) => handleSaveEdit(e, habit)}
                  className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--accent-primary)] space-y-2"
                >
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="습관 이름"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm font-medium focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-[var(--text-muted)]">주간 목표</span>
                      <select
                        value={editTarget}
                        onChange={(e) => setEditTarget(Number(e.target.value))}
                        className="px-2 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] tabular-nums"
                      >
                        {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                          <option key={n} value={n}>
                            주 {n}회
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] cursor-pointer"
                      >
                        취소
                      </button>
                      <button
                        type="submit"
                        disabled={!editTitle.trim()}
                        className="px-2.5 py-1 rounded-lg font-semibold disabled:opacity-40 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--accent-contrast)',
                        }}
                      >
                        저장
                      </button>
                    </div>
                  </div>
                </form>
              );
            }

            return (
              <div
                key={habit.id}
                className="group p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleHabitDate(habit.id, todayKst)}
                    className="flex items-start gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <span
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        doneToday
                          ? 'border-transparent'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                      }`}
                      style={
                        doneToday
                          ? {
                              backgroundColor: 'var(--accent-primary)',
                              color: 'var(--accent-contrast)',
                            }
                          : undefined
                      }
                    >
                      {doneToday && <Check className="w-3.5 h-3.5" />}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold truncate">{habit.title}</p>
                        <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[11px] font-bold text-[var(--accent-primary)] tabular-nums">
                          {individualRate}% ({weekDoneCount}/{target}회)
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
                        <span className="inline-flex items-center gap-0.5">
                          <Flame className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                          현재 연속 {currentStreak}일
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          <Award className="w-3 h-3 text-[var(--accent-primary)]" />
                          최고 연속 {bestStreak}일
                        </span>
                        <span>·</span>
                        <span>주 {target}회 목표</span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(habit)}
                      aria-label="습관 수정"
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] opacity-75 group-hover:opacity-100 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHabit(habit.id)}
                      aria-label="습관 삭제"
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-600 opacity-75 group-hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Individual Progress Bar & Weekly Day Pills */}
                <div className="space-y-2">
                  <div className="h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${individualRate}%`,
                        backgroundColor: 'var(--accent-primary)',
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {weekDates.map((ymd) => {
                      const checked = habit.completedDates.includes(ymd);
                      const isToday = ymd === todayKst;
                      const isFuture = ymd > todayKst;
                      const dowLabel = SHORT_DOW_LABELS[getDayOfWeek(ymd)];
                      return (
                        <button
                          key={ymd}
                          type="button"
                          disabled={isFuture}
                          onClick={() => onToggleHabitDate(habit.id, ymd)}
                          title={`${ymd} (${dowLabel})`}
                          className={`py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed tabular-nums ${
                            checked
                              ? 'border-transparent font-bold'
                              : isToday
                              ? 'border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                          }`}
                          style={
                            checked
                              ? {
                                  backgroundColor: 'var(--accent-primary)',
                                  color: 'var(--accent-contrast)',
                                }
                              : undefined
                          }
                        >
                          {dowLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

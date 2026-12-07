import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  DailyCheckinItem,
  FocusEntry,
  HabitItem,
  OneThingItem,
  RoutineItem,
  TodoItem,
} from '../../types/planner';
import { formatKoreanMonthDay, getWeekDates, parseYmd } from '../../utils/dateKst';

interface ActivitySummaryWidgetProps {
  todayKst: string;
  weekStart: 'sunday' | 'monday';
  todos: TodoItem[];
  habits: HabitItem[];
  oneThings: OneThingItem[];
  routines: RoutineItem[];
  focusEntries: FocusEntry[];
  dailyCheckins: DailyCheckinItem[];
}

function getStudyMinutes(entry: FocusEntry): number {
  if (typeof entry.actualSeconds === 'number' && entry.actualSeconds > 0) {
    return Math.round(entry.actualSeconds / 60);
  }
  return Math.max(0, Math.round(entry.actualMinutes || 0));
}

function formatHoursAndMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h > 0 && m > 0) return `${h}시간 ${m}분`;
  if (h > 0) return `${h}시간`;
  return `${m}분`;
}

export const ActivitySummaryWidget: React.FC<ActivitySummaryWidgetProps> = ({
  todayKst,
  weekStart,
  todos,
  habits,
  oneThings,
  routines,
  focusEntries,
  dailyCheckins,
}) => {
  const [period, setPeriod] = useState<'week' | 'month'>('week');

  const currentMonthKey = todayKst.slice(0, 7);
  const weekDates = useMemo(
    () => getWeekDates(todayKst, weekStart),
    [todayKst, weekStart]
  );

  const summary = useMemo(() => {
    const inPeriod = (ymd: string): boolean => {
      if (!ymd) return false;
      return period === 'week'
        ? weekDates.includes(ymd)
        : ymd.startsWith(currentMonthKey);
    };

    const todosInPeriod = todos.filter((t) => inPeriod(t.dueDate));
    const completedTodos = todosInPeriod.filter((t) => t.completed).length;

    let habitChecks = 0;
    for (const h of habits) {
      for (const d of h.completedDates) {
        if (inPeriod(d)) habitChecks += 1;
      }
    }

    let routineChecks = 0;
    for (const r of routines) {
      for (const d of r.completedDates) {
        if (inPeriod(d)) routineChecks += 1;
      }
    }

    const oneThingsInPeriod = oneThings.filter((o) => inPeriod(o.date));
    const completedOneThings = oneThingsInPeriod.filter((o) => o.completed).length;

    const studyEntries = focusEntries.filter(
      (f) => f.entryType !== 'break' && inPeriod(f.date)
    );
    const breakEntries = focusEntries.filter(
      (f) => f.entryType === 'break' && inPeriod(f.date)
    );
    const studyMinutes = studyEntries.reduce((s, f) => s + getStudyMinutes(f), 0);
    const breakMinutes = breakEntries.reduce((s, f) => s + getStudyMinutes(f), 0);

    const checkinsInPeriod = dailyCheckins.filter((c) => inPeriod(c.date));
    const energyEntries = checkinsInPeriod.filter(
      (c): c is DailyCheckinItem & { energy: 1 | 2 | 3 | 4 | 5 } =>
        typeof c.energy === 'number'
    );
    const avgEnergy =
      energyEntries.length > 0
        ? (
            energyEntries.reduce((s, c) => s + c.energy, 0) / energyEntries.length
          ).toFixed(1)
        : null;

    // Daily breakdown bars for week view (7 days) or month view (weekly buckets 1~5)
    const bars: Array<{ label: string; actions: number; minutes: number }> =
      period === 'week'
        ? weekDates.map((ymd) => {
            const { day } = parseYmd(ymd);
            const dayTodosDone = todos.filter(
              (t) => t.dueDate === ymd && t.completed
            ).length;
            const dayHabitsDone = habits.filter((h) =>
              h.completedDates.includes(ymd)
            ).length;
            const dayRoutinesDone = routines.filter((r) =>
              r.completedDates.includes(ymd)
            ).length;
            const dayOneDone = oneThings.filter(
              (o) => o.date === ymd && o.completed
            ).length;
            const dayStudyMins = focusEntries
              .filter((f) => f.entryType !== 'break' && f.date === ymd)
              .reduce((s, f) => s + getStudyMinutes(f), 0);
            return {
              label: `${day}일`,
              actions: dayTodosDone + dayHabitsDone + dayRoutinesDone + dayOneDone,
              minutes: dayStudyMins,
            };
          })
        : [1, 2, 3, 4, 5].map((wk) => {
            const inBucket = (ymd: string) => {
              if (!ymd.startsWith(currentMonthKey)) return false;
              const d = parseYmd(ymd).day;
              const bucket = Math.min(5, Math.ceil(d / 7));
              return bucket === wk;
            };
            const wkTodos = todos.filter(
              (t) => inBucket(t.dueDate) && t.completed
            ).length;
            const wkHabits = habits.reduce(
              (s, h) => s + h.completedDates.filter(inBucket).length,
              0
            );
            const wkRoutines = routines.reduce(
              (s, r) => s + r.completedDates.filter(inBucket).length,
              0
            );
            const wkOnes = oneThings.filter(
              (o) => inBucket(o.date) && o.completed
            ).length;
            const wkMinutes = focusEntries
              .filter((f) => f.entryType !== 'break' && inBucket(f.date))
              .reduce((s, f) => s + getStudyMinutes(f), 0);
            return {
              label: `${wk}주차`,
              actions: wkTodos + wkHabits + wkRoutines + wkOnes,
              minutes: wkMinutes,
            };
          });

    const totalActions =
      completedTodos + habitChecks + routineChecks + completedOneThings;
    const hasAnyData =
      todosInPeriod.length > 0 ||
      habitChecks > 0 ||
      routineChecks > 0 ||
      oneThingsInPeriod.length > 0 ||
      studyMinutes > 0 ||
      breakMinutes > 0 ||
      checkinsInPeriod.length > 0;

    return {
      todosInPeriod: todosInPeriod.length,
      completedTodos,
      habitChecks,
      routineChecks,
      oneThingsInPeriod: oneThingsInPeriod.length,
      completedOneThings,
      studyMinutes,
      breakMinutes,
      checkinsCount: checkinsInPeriod.length,
      avgEnergy,
      bars,
      totalActions,
      hasAnyData,
    };
  }, [
    period,
    weekDates,
    currentMonthKey,
    todos,
    habits,
    routines,
    oneThings,
    focusEntries,
    dailyCheckins,
  ]);

  const maxBarScore = Math.max(
    1,
    ...summary.bars.map((b) => b.actions * 20 + b.minutes)
  );

  const periodRangeLabel =
    period === 'week'
      ? `${formatKoreanMonthDay(weekDates[0])} ~ ${formatKoreanMonthDay(
          weekDates[weekDates.length - 1]
        )}`
      : `${currentMonthKey.replace('-', '년 ')}월 전체`;

  return (
    <div className="planner-surface rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            <h3 className="text-base font-bold">주간·월간 실천 및 집중 시간 요약</h3>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
            {periodRangeLabel} · 실제 기록된 할 일, 습관, 원씽, 집중 타이머 기반
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[var(--bg-subtle)] text-xs">
          <button
            type="button"
            onClick={() => setPeriod('week')}
            className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${
              period === 'week'
                ? 'bg-[var(--bg-surface)] font-semibold shadow-xs'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            이번 주
          </button>
          <button
            type="button"
            onClick={() => setPeriod('month')}
            className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${
              period === 'month'
                ? 'bg-[var(--bg-surface)] font-semibold shadow-xs'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            이번 달
          </button>
        </div>
      </div>

      {!summary.hasAnyData ? (
        <div className="p-6 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-center space-y-1">
          <p className="text-sm font-semibold text-[var(--text-secondary)]">
            아직 {period === 'week' ? '이번 주' : '이번 달'}에 기록된 실천·집중 데이터가 없습니다.
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            할 일 완료, 습관 체크, 오늘의 원씽, 또는 집중 타이머를 사용하면 실제 수치가 이곳에 집계됩니다.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
              <p className="text-[11px] text-[var(--text-muted)]">실제 집중 시간</p>
              <p className="text-base sm:text-lg font-bold text-[var(--accent-primary)] tabular-nums mt-0.5">
                {formatHoursAndMinutes(summary.studyMinutes)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                휴식 {formatHoursAndMinutes(summary.breakMinutes)}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
              <p className="text-[11px] text-[var(--text-muted)]">완료한 할 일</p>
              <p className="text-base sm:text-lg font-bold tabular-nums mt-0.5">
                {summary.todosInPeriod === 0
                  ? '—'
                  : `${summary.completedTodos} / ${summary.todosInPeriod}`}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                {summary.todosInPeriod === 0
                  ? '기간 내 할 일 없음'
                  : `달성 ${Math.round(
                      (summary.completedTodos / summary.todosInPeriod) * 100
                    )}%`}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
              <p className="text-[11px] text-[var(--text-muted)]">습관 · 루틴 · 원씽</p>
              <p className="text-base sm:text-lg font-bold tabular-nums mt-0.5">
                {summary.habitChecks + summary.routineChecks + summary.completedOneThings}회
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                원씽 {summary.completedOneThings}/{summary.oneThingsInPeriod} · 습관{' '}
                {summary.habitChecks}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
              <p className="text-[11px] text-[var(--text-muted)]">체크인 · 평균 컨디션</p>
              <p className="text-base sm:text-lg font-bold tabular-nums mt-0.5">
                {summary.avgEnergy ? `${summary.avgEnergy} / 5` : '—'}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                회고 {summary.checkinsCount}일 기록
              </p>
            </div>
          </div>

          {/* Activity Rhythm Bars */}
          <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>{period === 'week' ? '요일별 실천 · 집중 리듬' : '주차별 실천 · 집중 리듬'}</span>
              <span className="tabular-nums">총 실천 {summary.totalActions}건</span>
            </div>
            <div
              className={`grid gap-2 items-end h-24 pt-2 ${
                period === 'week' ? 'grid-cols-7' : 'grid-cols-5'
              }`}
            >
              {summary.bars.map((b) => {
                const score = b.actions * 20 + b.minutes;
                const heightPct =
                  score === 0 ? 6 : Math.max(14, Math.round((score / maxBarScore) * 100));
                return (
                  <div
                    key={b.label}
                    className="flex flex-col items-center justify-end gap-1 h-full min-w-0"
                    title={`${b.label}: 실천 ${b.actions}건 · 집중 ${b.minutes}분`}
                  >
                    <div className="w-full max-w-[32px] flex-1 flex items-end">
                      <div
                        className="w-full rounded-t-md transition-all"
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor:
                            score > 0 ? 'var(--accent-primary)' : 'var(--bg-subtle)',
                        }}
                      />
                    </div>
                    <span className="text-[10px] text-[var(--text-muted)] tabular-nums truncate w-full text-center">
                      {b.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

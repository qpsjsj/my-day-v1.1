import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Dumbbell,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import {
  RoutineItem,
  UserProfile,
  WeekStartDay,
  WorkoutCategory,
  WorkoutCoachProfile,
  WorkoutExperienceLevel,
  WorkoutGoal,
  WorkoutIntensity,
} from '../../types/planner';
import { getDayOfWeek, getWeekDates } from '../../utils/dateKst';

interface AiWorkoutRecommendation {
  title: string;
  category: WorkoutCategory;
  durationMinutes: number;
  difficulty: WorkoutIntensity;
  guide: string;
}

interface WorkoutCoachWidgetProps {
  todayKst: string;
  weekStart?: WeekStartDay;
  profile: UserProfile;
  routines: RoutineItem[];
  onUpdateWorkoutCoach: (coach: WorkoutCoachProfile) => void;
  onAddRoutine: (item: RoutineItem) => void;
  onUpdateRoutine: (item: RoutineItem) => void;
  onToggleRoutineToday: (id: string, dateYmd: string) => void;
  onDeleteRoutine: (id: string) => void;
}

const DEFAULT_COACH: WorkoutCoachProfile = {
  experience: 'beginner_zero',
  goal: '기초 체력 다지기',
  intensity: 'gentle',
  preferredCategory: '전체',
};

const EXPERIENCE_OPTIONS: Array<{ id: WorkoutExperienceLevel; label: string }> = [
  { id: 'beginner_zero', label: '운동 완전 초보' },
  { id: 'novice', label: '가끔 스트레칭·걷기' },
  { id: 'light_regular', label: '주 1~2회 가벼운 운동' },
];

const GOAL_OPTIONS: WorkoutGoal[] = [
  '기초 체력 다지기',
  '유연성 · 자세 교정',
  '기분 전환 · 스트레스 해소',
  '가벼운 체중 관리',
];

const CATEGORY_OPTIONS: Array<'전체' | WorkoutCategory> = [
  '전체',
  '스트레칭',
  '걷기',
  '요가',
  '맨몸 운동',
];

const INTENSITY_OPTIONS: Array<{ id: WorkoutIntensity; label: string; desc: string }> = [
  { id: 'gentle', label: '아주 순하게', desc: '관절 부담 최소화 · 5~15분' },
  { id: 'moderate', label: '무리 없는 보통', desc: '천천히 호흡하며 · 10~20분' },
  { id: 'lively', label: '조금 활기차게', desc: '충분한 휴식 포함 · 15~25분' },
];

const INTENSITY_LABELS: Record<WorkoutIntensity, string> = {
  gentle: '순하게',
  moderate: '보통',
  lively: '활기차게',
};

const SHORT_DOW_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

export const WorkoutCoachWidget: React.FC<WorkoutCoachWidgetProps> = ({
  todayKst,
  weekStart = 'sunday',
  profile,
  routines,
  onUpdateWorkoutCoach,
  onAddRoutine,
  onUpdateRoutine,
  onToggleRoutineToday,
  onDeleteRoutine,
}) => {
  const coach = profile.workoutCoach ?? DEFAULT_COACH;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [planSummary, setPlanSummary] = useState<string>(coach.lastPlanSummary || '');
  const [safetyTip, setSafetyTip] = useState<string>(coach.lastSafetyTip || '');
  const [recommendedWorkouts, setRecommendedWorkouts] = useState<AiWorkoutRecommendation[]>([]);
  const [expandedGuideId, setExpandedGuideId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const workoutRoutines = useMemo(
    () => routines.filter((r) => r.timeOfDay === '운동' || r.source === 'ai_coach'),
    [routines]
  );

  const weekDates = useMemo(
    () => getWeekDates(todayKst, weekStart),
    [todayKst, weekStart]
  );

  const weeklyStats = useMemo(() => {
    let totalCount = 0;
    let totalMinutes = 0;
    const perDay = weekDates.map((ymd) => {
      const doneToday = workoutRoutines.filter((r) => r.completedDates.includes(ymd));
      const dayMinutes = doneToday.reduce((s, r) => s + r.durationMinutes, 0);
      totalCount += doneToday.length;
      totalMinutes += dayMinutes;
      return {
        ymd,
        count: doneToday.length,
        minutes: dayMinutes,
      };
    });

    const todayCompletedCount = workoutRoutines.filter((r) =>
      r.completedDates.includes(todayKst)
    ).length;

    return {
      totalCount,
      totalMinutes,
      todayCompletedCount,
      perDay,
    };
  }, [workoutRoutines, weekDates, todayKst]);

  const handleCoachChange = (patch: Partial<WorkoutCoachProfile>) => {
    onUpdateWorkoutCoach({
      ...coach,
      ...patch,
    });
  };

  const handleAdjustIntensityStep = (direction: -1 | 1) => {
    const order: WorkoutIntensity[] = ['gentle', 'moderate', 'lively'];
    const currentIdx = order.indexOf(coach.intensity);
    const nextIdx = Math.min(order.length - 1, Math.max(0, currentIdx + direction));
    if (nextIdx === currentIdx) return;
    const nextIntensity = order[nextIdx];
    handleCoachChange({ intensity: nextIntensity });

    // Also adjust suggested or active AI-coach routine durations gently without overexerting
    setRecommendedWorkouts((prev) =>
      prev.map((w) => ({
        ...w,
        difficulty: nextIntensity,
        durationMinutes:
          direction < 0
            ? Math.max(5, w.durationMinutes - 5)
            : Math.min(25, w.durationMinutes + 5),
      }))
    );
  };

  const handleStopAiWorkout = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setLoading(false);
    setNotice('AI 운동 계획 생성을 중단했습니다.');
  };

  const handleFetchAiWorkout = async () => {
    if (loading) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/ai/workout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          todayKst,
          preferences: {
            experience: coach.experience,
            goal: coach.goal,
            intensity: coach.intensity,
            preferredCategory: coach.preferredCategory,
            ageGroup: profile.ageGroup,
            weeklyCompletedCount: weeklyStats.totalCount,
            weeklyCompletedMinutes: weeklyStats.totalMinutes,
          },
        }),
      });
      const data = (await res.json()) as {
        planSummary?: string;
        safetyTip?: string;
        workouts?: AiWorkoutRecommendation[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'AI 맞춤 운동 추천을 불러오지 못했습니다.');
        return;
      }
      const nextSummary = data.planSummary || '';
      const nextTip = data.safetyTip || '';
      setPlanSummary(nextSummary);
      setSafetyTip(nextTip);
      setRecommendedWorkouts(Array.isArray(data.workouts) ? data.workouts : []);
      onUpdateWorkoutCoach({
        ...coach,
        lastPlanSummary: nextSummary,
        lastSafetyTip: nextTip,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setError('네트워크 오류로 AI 운동 코치 응답을 가져오지 못했습니다.');
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setLoading(false);
    }
  };

  const isRoutineAdded = (title: string) =>
    workoutRoutines.some((r) => r.title.trim().toLowerCase() === title.trim().toLowerCase());

  const handleAddRecommendedWorkout = (rec: AiWorkoutRecommendation, offset = 0) => {
    if (isRoutineAdded(rec.title)) return;
    onAddRoutine({
      id: `rtn-ai-${Date.now()}-${offset}`,
      title: rec.title,
      timeOfDay: '운동',
      durationMinutes: rec.durationMinutes,
      completedDates: [],
      source: 'ai_coach',
      workoutCategory: rec.category,
      difficulty: rec.difficulty,
      guide: rec.guide,
    });
  };

  const handleAddAllRecommended = () => {
    recommendedWorkouts.forEach((w, idx) => {
      handleAddRecommendedWorkout(w, idx);
    });
  };

  const handleStepRoutineDuration = (routine: RoutineItem, delta: -5 | 5) => {
    const nextDuration = Math.min(45, Math.max(5, routine.durationMinutes + delta));
    const nextDiff: WorkoutIntensity =
      nextDuration <= 12 ? 'gentle' : nextDuration <= 20 ? 'moderate' : 'lively';
    onUpdateRoutine({
      ...routine,
      durationMinutes: nextDuration,
      difficulty: nextDiff,
    });
  };

  return (
    <div className="planner-surface rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-[var(--accent-primary)]" />
            <h3 className="text-base font-bold">초보자 맞춤 AI 운동 코치</h3>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            스트레칭·걷기·요가·맨몸 운동을 내 체력과 경험에 맞게 무리 없이 추천받으세요.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleFetchAiWorkout()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
            }}
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{loading ? '추천 생성 중...' : 'AI 운동 계획 추천'}</span>
          </button>

          {loading && (
            <button
              type="button"
              onClick={handleStopAiWorkout}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300 hover:bg-red-500/20 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>정지</span>
            </button>
          )}
        </div>
      </div>

      {/* Preferences + Gentle Intensity Stepper */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--text-muted)]">
            운동 경험
          </label>
          <select
            value={coach.experience}
            onChange={(e) =>
              handleCoachChange({ experience: e.target.value as WorkoutExperienceLevel })
            }
            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
          >
            {EXPERIENCE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--text-muted)]">
            운동 목표
          </label>
          <select
            value={coach.goal}
            onChange={(e) => handleCoachChange({ goal: e.target.value as WorkoutGoal })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
          >
            {GOAL_OPTIONS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--text-muted)]">
            추천 운동 종류
          </label>
          <div className="flex flex-wrap gap-1">
            {CATEGORY_OPTIONS.map((cat) => {
              const active = coach.preferredCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCoachChange({ preferredCategory: cat })}
                  className={`px-2 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                    active
                      ? 'border-transparent font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--accent-contrast)',
                        }
                      : undefined
                  }
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-semibold text-[var(--text-muted)]">
              무리하지 않는 난이도 조절
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={coach.intensity === 'gentle'}
                onClick={() => handleAdjustIntensityStep(-1)}
                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] cursor-pointer disabled:opacity-40"
              >
                <ArrowDown className="w-3 h-3" />
                <span>더 순하게</span>
              </button>
              <button
                type="button"
                disabled={coach.intensity === 'lively'}
                onClick={() => handleAdjustIntensityStep(1)}
                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] cursor-pointer disabled:opacity-40"
              >
                <ArrowUp className="w-3 h-3" />
                <span>조금 더</span>
              </button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {INTENSITY_OPTIONS.map((opt) => {
              const active = coach.intensity === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleCoachChange({ intensity: opt.id })}
                  title={opt.desc}
                  className={`px-2 py-1.5 rounded-lg text-[11px] border cursor-pointer text-center ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-surface)] font-bold text-[var(--accent-primary)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Stopped Notice */}
      {notice && (
        <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[11px] underline shrink-0 cursor-pointer"
          >
            닫기
          </button>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-[11px] underline shrink-0 cursor-pointer"
          >
            닫기
          </button>
        </div>
      )}

      {/* AI Plan Results */}
      {(planSummary || recommendedWorkouts.length > 0) && (
        <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--accent-primary)]/35 space-y-3">
          {planSummary && (
            <p className="text-xs font-medium text-[var(--text-primary)] leading-relaxed">
              {planSummary}
            </p>
          )}
          {safetyTip && (
            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] text-[var(--text-secondary)]">
              <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
              <span>{safetyTip}</span>
            </div>
          )}

          {recommendedWorkouts.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">추천 운동 루틴</span>
                <button
                  type="button"
                  onClick={handleAddAllRecommended}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  추천 운동 전체 추가
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {recommendedWorkouts.map((rec, idx) => {
                  const added = isRoutineAdded(rec.title);
                  return (
                    <div
                      key={`${rec.title}-${idx}`}
                      className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[10px] font-semibold text-[var(--accent-primary)]">
                            {rec.category} · {INTENSITY_LABELS[rec.difficulty]}
                          </span>
                          <span className="text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
                            {rec.durationMinutes}분
                          </span>
                        </div>
                        <p className="text-xs font-bold">{rec.title}</p>
                        <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                          {rec.guide}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={added}
                        onClick={() => handleAddRecommendedWorkout(rec, idx)}
                        className="w-full py-1.5 rounded-lg text-[11px] font-semibold border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-1"
                      >
                        {added ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>내 운동 목록에 추가됨</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3 h-3" />
                            <span>내 운동에 추가</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Weekly Workout Record + Today Workout Check List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Today Check List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-secondary)]">
              오늘의 운동 체크 ({weeklyStats.todayCompletedCount}/{workoutRoutines.length} 완료)
            </span>
          </div>
          <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1">
            {workoutRoutines.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-5 text-center rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                아직 등록된 운동이 없습니다. 위에서 AI 추천을 받아 추가해 보세요.
              </p>
            ) : (
              workoutRoutines.map((routine) => {
                const done = routine.completedDates.includes(todayKst);
                const guideOpen = expandedGuideId === routine.id;
                return (
                  <div
                    key={routine.id}
                    className="p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleRoutineToday(routine.id, todayKst)}
                        className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            done
                              ? 'border-transparent'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                          }`}
                          style={
                            done
                              ? {
                                  backgroundColor: 'var(--accent-primary)',
                                  color: 'var(--accent-contrast)',
                                }
                              : undefined
                          }
                        >
                          {done && <Check className="w-3 h-3" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-xs truncate ${
                              done ? 'line-through text-[var(--text-muted)]' : 'font-semibold'
                            }`}
                          >
                            {routine.title}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                            {routine.workoutCategory || routine.timeOfDay} · {routine.durationMinutes}분
                            {routine.difficulty ? ` · ${INTENSITY_LABELS[routine.difficulty]}` : ''}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStepRoutineDuration(routine, -5)}
                          title="운동 시간 5분 줄이기 (부담 완화)"
                          className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[10px] tabular-nums cursor-pointer"
                        >
                          -5분
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStepRoutineDuration(routine, 5)}
                          title="운동 시간 5분 늘리기"
                          className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[10px] tabular-nums cursor-pointer"
                        >
                          +5분
                        </button>
                        {routine.guide && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedGuideId(guideOpen ? null : routine.id)
                            }
                            className="px-1.5 py-0.5 rounded border border-[var(--border-hairline)] text-[10px] text-[var(--text-secondary)] cursor-pointer"
                          >
                            {guideOpen ? '가이드 닫기' : '방법'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteRoutine(routine.id)}
                          aria-label="운동 삭제"
                          className="p-1 text-[var(--text-muted)] hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {guideOpen && routine.guide && (
                      <p className="text-[11px] text-[var(--text-secondary)] pl-6 leading-relaxed">
                        {routine.guide}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Weekly Workout Record */}
        <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span className="text-xs font-bold">주간 운동 기록</span>
            </div>
            <span className="text-xs font-bold text-[var(--accent-primary)] tabular-nums">
              {weeklyStats.totalCount}회 · {weeklyStats.totalMinutes}분
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {weeklyStats.perDay.map((d) => {
              const dowLabel = SHORT_DOW_LABELS[getDayOfWeek(d.ymd)];
              const isToday = d.ymd === todayKst;
              const active = d.count > 0;
              return (
                <div
                  key={d.ymd}
                  className={`p-2 rounded-lg border text-center space-y-1 ${
                    active
                      ? 'border-transparent'
                      : isToday
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-surface)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--accent-contrast)',
                        }
                      : undefined
                  }
                >
                  <p className="text-[11px] font-bold">{dowLabel}</p>
                  <p className="text-[10px] tabular-nums opacity-90">
                    {active ? `${d.minutes}분` : '—'}
                  </p>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-[var(--text-muted)]">
            {weeklyStats.totalCount === 0
              ? '이번 주 첫 가벼운 스트레칭이나 10분 걷기부터 기록해 보세요.'
              : `이번 주 총 ${weeklyStats.totalCount}번(${weeklyStats.totalMinutes}분) 몸을 움직였어요.`}
          </p>
        </div>
      </div>
    </div>
  );
};

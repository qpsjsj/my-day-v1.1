import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRightCircle,
  Check,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import {
  DDayItem,
  HabitItem,
  ImportanceLevel,
  ScheduleEvent,
  TodoItem,
  UserProfile,
} from '../../types/planner';
import {
  addDaysYmd,
  formatKoreanMonthDay,
  getSchedulesForDate,
  isValidYmd,
} from '../../utils/dateKst';

interface RecommendedTodo {
  title: string;
  importance: ImportanceLevel;
  category: string;
  reason: string;
}

interface TodoWidgetProps {
  todayKst: string;
  selectedDate: string;
  todos: TodoItem[];
  profile?: UserProfile;
  schedules?: ScheduleEvent[];
  ddays?: DDayItem[];
  habits?: HabitItem[];
  onAddTodo: (todo: TodoItem) => void;
  onUpdateTodo: (todo: TodoItem) => void;
  onToggleTodo: (id: string) => void;
  onDeleteTodo: (id: string) => void;
  onMoveUnfinishedToDate: (fromDate: string | 'all_past', targetDate: string) => void;
}

export const TodoWidget: React.FC<TodoWidgetProps> = ({
  todayKst,
  selectedDate,
  todos,
  profile,
  schedules = [],
  ddays = [],
  habits = [],
  onAddTodo,
  onUpdateTodo,
  onToggleTodo,
  onDeleteTodo,
  onMoveUnfinishedToDate,
}) => {
  const [title, setTitle] = useState('');
  const [importance, setImportance] = useState<ImportanceLevel>('medium');
  const [dueDate, setDueDate] = useState(selectedDate);
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [moveTargetDate, setMoveTargetDate] = useState(addDaysYmd(todayKst, 1));
  const [showMoveOptions, setShowMoveOptions] = useState(false);
  const [moveMessage, setMoveMessage] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editImportance, setEditImportance] = useState<ImportanceLevel>('medium');
  const [editDueDate, setEditDueDate] = useState(selectedDate);
  const [editCategory, setEditCategory] = useState('할 일');

  // AI today todo recommendation state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendedTodo[]>([]);
  const [addedTitles, setAddedTitles] = useState<string[]>([]);

  const aiAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setDueDate(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
    };
  }, []);

  const filteredTodos = todos
    .filter((t) => {
      if (filter === 'pending') return !t.completed;
      if (filter === 'completed') return t.completed;
      return true;
    })
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const weight = { high: 0, medium: 1, low: 2 };
      return weight[a.importance] - weight[b.importance];
    });

  const completedCount = todos.filter((t) => t.completed).length;
  const pendingCount = todos.length - completedCount;
  const completionRateLabel =
    todos.length === 0 ? '—' : `${Math.round((completedCount / todos.length) * 100)}%`;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAddTodo({
      id: `todo-${Date.now()}`,
      title: trimmed,
      completed: false,
      importance,
      dueDate: isValidYmd(dueDate) ? dueDate : selectedDate,
      category: '할 일',
    });
    setTitle('');
  };

  const startEditing = (todo: TodoItem) => {
    setEditingId(todo.id);
    setEditTitle(todo.title);
    setEditImportance(todo.importance);
    setEditDueDate(todo.dueDate);
    setEditCategory(todo.category || '할 일');
  };

  const handleSaveEdit = (e: React.FormEvent, original: TodoItem) => {
    e.preventDefault();
    const trimmed = editTitle.trim();
    if (!trimmed) return;
    onUpdateTodo({
      ...original,
      title: trimmed,
      importance: editImportance,
      dueDate: isValidYmd(editDueDate) ? editDueDate : original.dueDate,
      category: editCategory.trim() || '할 일',
    });
    setEditingId(null);
  };

  const handleStopRecommendations = () => {
    if (aiAbortRef.current) {
      aiAbortRef.current.abort();
      aiAbortRef.current = null;
    }
    setAiLoading(false);
    setAiNotice('AI 오늘 할 일 추천 생성을 중단했습니다.');
  };

  const handleFetchRecommendations = async () => {
    if (aiLoading) return;
    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;

    setAiLoading(true);
    setAiError(null);
    setAiNotice(null);
    try {
      const todaySchedules = getSchedulesForDate(schedules, todayKst).map((ev) => ({
        title: ev.title,
        startTime: ev.startTime,
        endTime: ev.endTime,
        category: ev.category,
      }));
      const res = await fetch('/api/ai/recommend-todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          todayKst,
          selectedDate,
          context: {
            profile: profile
              ? {
                  lifestyle: profile.lifestyle,
                  weeklyGoal: profile.weeklyGoal,
                  purposes: profile.purposes,
                  busyHours: profile.busyHours,
                }
              : undefined,
            todaySchedules,
            upcomingDdays: ddays.slice(0, 5).map((d) => ({
              title: d.title,
              targetDate: d.targetDate,
            })),
            existingTodos: todos.slice(0, 20).map((t) => ({
              title: t.title,
              completed: t.completed,
              dueDate: t.dueDate,
            })),
            habits: habits.slice(0, 10).map((h) => h.title),
          },
        }),
      });
      const data = (await res.json()) as {
        summary?: string;
        recommendations?: RecommendedTodo[];
        error?: string;
      };
      if (!res.ok) {
        setAiError(data.error || 'AI 오늘 할 일 추천을 불러오지 못했습니다.');
        return;
      }
      setAiSummary(data.summary || null);
      setRecommendations(Array.isArray(data.recommendations) ? data.recommendations : []);
      setAddedTitles([]);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setAiError('네트워크 오류로 AI 추천을 가져오지 못했습니다.');
    } finally {
      if (aiAbortRef.current === controller) {
        aiAbortRef.current = null;
      }
      setAiLoading(false);
    }
  };

  const isAlreadyInTodos = (recTitle: string) => {
    const normalized = recTitle.trim().toLowerCase();
    return (
      addedTitles.some((t) => t.toLowerCase() === normalized) ||
      todos.some((t) => t.title.trim().toLowerCase() === normalized)
    );
  };

  const handleAddRecommended = (rec: RecommendedTodo, idxOffset = 0) => {
    if (isAlreadyInTodos(rec.title)) return;
    onAddTodo({
      id: `todo-ai-${Date.now()}-${idxOffset}`,
      title: rec.title,
      completed: false,
      importance: rec.importance,
      dueDate: isValidYmd(selectedDate) ? selectedDate : todayKst,
      category: rec.category || '할 일',
    });
    setAddedTitles((prev) => [...prev, rec.title]);
  };

  const handleAddAllRecommended = () => {
    recommendations.forEach((rec, i) => {
      if (!isAlreadyInTodos(rec.title)) {
        handleAddRecommended(rec, i);
      }
    });
  };

  return (
    <div className="planner-surface rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold">할 일 목록</h3>
            <span className="px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[11px] font-bold text-[var(--accent-primary)] tabular-nums">
              완료율 {completionRateLabel}
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)] tabular-nums mt-0.5">
            {todos.length === 0
              ? '등록된 할 일이 없습니다.'
              : `남은 항목 ${pendingCount}개 · 완료 ${completedCount}개 · 전체 ${todos.length}개`}
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => void handleFetchRecommendations()}
            disabled={aiLoading}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)] text-[var(--accent-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50 cursor-pointer"
          >
            {aiLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{aiLoading ? '추천 중...' : 'AI 오늘 할 일 추천'}</span>
          </button>

          {aiLoading && (
            <button
              type="button"
              onClick={handleStopRecommendations}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300 hover:bg-red-500/20 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>정지</span>
            </button>
          )}

          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-subtle)]">
            {(
              [
                { id: 'all', label: '전체' },
                { id: 'pending', label: '미완료' },
                { id: 'completed', label: '완료' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-2.5 py-1 rounded-md text-xs cursor-pointer transition-colors ${
                  filter === f.id
                    ? 'bg-[var(--bg-surface)] font-semibold shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* AI Stopped Notice */}
      {aiNotice && (
        <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] flex items-center justify-between gap-2">
          <span>{aiNotice}</span>
          <button
            type="button"
            onClick={() => setAiNotice(null)}
            className="text-[11px] underline shrink-0 cursor-pointer"
          >
            닫기
          </button>
        </div>
      )}

      {/* AI Error Banner */}
      {aiError && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{aiError}</span>
          </div>
          <button
            type="button"
            onClick={() => setAiError(null)}
            className="text-[11px] underline shrink-0 cursor-pointer"
          >
            닫기
          </button>
        </div>
      )}

      {/* AI Recommendations Panel */}
      {recommendations.length > 0 && (
        <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--accent-primary)]/35 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span className="text-xs font-bold">AI 오늘 추천 할 일</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAddAllRecommended}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                }}
              >
                전체 추가
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecommendations([]);
                  setAiSummary(null);
                }}
                className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                닫기
              </button>
            </div>
          </div>

          {aiSummary && (
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {aiSummary}
            </p>
          )}

          <div className="space-y-1.5">
            {recommendations.map((rec, idx) => {
              const added = isAlreadyInTodos(rec.title);
              return (
                <div
                  key={`${rec.title}-${idx}`}
                  className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold">{rec.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {rec.category} ·{' '}
                      {rec.importance === 'high'
                        ? '중요'
                        : rec.importance === 'medium'
                        ? '보통'
                        : '여유'}
                      {rec.reason ? ` — ${rec.reason}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={added}
                    onClick={() => handleAddRecommended(rec, idx)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer disabled:opacity-50 border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                  >
                    {added ? '추가됨' : '+ 추가'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Add Form */}
      <form onSubmit={handleAdd} className="space-y-2">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="할 일을 입력하세요"
            className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            aria-label="할 일 추가"
            className="px-3 py-2 rounded-xl text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0 inline-flex items-center gap-1"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>추가</span>
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={importance}
            onChange={(e) => setImportance(e.target.value as ImportanceLevel)}
            className="px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
            aria-label="중요도"
          >
            <option value="high">중요도: 높음</option>
            <option value="medium">중요도: 보통</option>
            <option value="low">중요도: 낮음</option>
          </select>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs tabular-nums"
            aria-label="마감일"
          />
        </div>
      </form>

      {/* Todo List */}
      <div className="space-y-1.5 max-h-[280px] overflow-y-auto pr-1">
        {todos.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] py-6 text-center">
            등록된 할 일이 없습니다.
          </p>
        ) : filteredTodos.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] py-6 text-center">
            선택한 필터에 해당하는 할 일이 없습니다.
          </p>
        ) : (
          filteredTodos.map((todo) => {
            const isEditing = editingId === todo.id;

            if (isEditing) {
              return (
                <form
                  key={todo.id}
                  onSubmit={(e) => handleSaveEdit(e, todo)}
                  className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--accent-primary)] space-y-2"
                >
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setEditingId(null);
                      }
                    }}
                    placeholder="할 일 내용"
                    autoFocus
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm font-medium focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={editImportance}
                        onChange={(e) => setEditImportance(e.target.value as ImportanceLevel)}
                        aria-label="수정 중요도"
                        className="px-2 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                      >
                        <option value="high">중요</option>
                        <option value="medium">보통</option>
                        <option value="low">여유</option>
                      </select>
                      <input
                        type="date"
                        value={editDueDate}
                        onChange={(e) => setEditDueDate(e.target.value)}
                        aria-label="수정 마감일"
                        className="px-2 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] tabular-nums"
                      />
                      <input
                        type="text"
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                        placeholder="분류"
                        aria-label="수정 분류"
                        className="w-20 px-2 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                      />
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
                key={todo.id}
                className="group flex items-start justify-between gap-2.5 p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              >
                <button
                  type="button"
                  onClick={() => onToggleTodo(todo.id)}
                  className="flex items-start gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                >
                  <span
                    className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                      todo.completed
                        ? 'border-transparent'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                    }`}
                    style={
                      todo.completed
                        ? {
                            backgroundColor: 'var(--accent-primary)',
                            color: 'var(--accent-contrast)',
                          }
                        : undefined
                    }
                  >
                    {todo.completed && <Check className="w-3 h-3" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm leading-snug ${
                        todo.completed
                          ? 'line-through text-[var(--text-muted)]'
                          : 'font-medium'
                      }`}
                    >
                      {todo.title}
                    </p>
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                      <span>
                        {todo.importance === 'high'
                          ? '중요'
                          : todo.importance === 'medium'
                          ? '보통'
                          : '여유'}
                      </span>
                      {todo.category && todo.category !== '할 일' && (
                        <>
                          <span>·</span>
                          <span>{todo.category}</span>
                        </>
                      )}
                      <span>·</span>
                      <span>{formatKoreanMonthDay(todo.dueDate)}</span>
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditing(todo)}
                    aria-label="할 일 수정"
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] opacity-75 group-hover:opacity-100 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTodo(todo.id)}
                    aria-label="할 일 삭제"
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-600 opacity-75 group-hover:opacity-100 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Move unfinished todos manually */}
      {pendingCount > 0 && (
        <div className="pt-2 border-t border-[var(--border-hairline)]">
          {!showMoveOptions ? (
            <button
              type="button"
              onClick={() => setShowMoveOptions(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
            >
              <ArrowRightCircle className="w-3.5 h-3.5" />
              <span>미완료 할 일 다른 날짜로 옮기기</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="date"
                value={moveTargetDate}
                onChange={(e) => setMoveTargetDate(e.target.value)}
                aria-label="이동할 날짜"
                className="px-2 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] tabular-nums"
              />
              <button
                type="button"
                disabled={!isValidYmd(moveTargetDate)}
                onClick={() => {
                  if (!isValidYmd(moveTargetDate)) return;
                  onMoveUnfinishedToDate('all_past', moveTargetDate);
                  setShowMoveOptions(false);
                  setMoveMessage(`${formatKoreanMonthDay(moveTargetDate)}로 이동했습니다.`);
                  window.setTimeout(() => setMoveMessage(''), 3000);
                }}
                className="px-3 py-1.5 rounded-lg font-semibold disabled:opacity-40 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                }}
              >
                선택 날짜로 이동
              </button>
              <button
                type="button"
                onClick={() => setShowMoveOptions(false)}
                className="px-2 py-1 text-[var(--text-muted)] cursor-pointer"
              >
                취소
              </button>
            </div>
          )}
          {moveMessage && (
            <p className="mt-1.5 text-[11px] text-[var(--accent-primary)] font-medium">
              {moveMessage}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { Check, Pencil, Sparkles, Target, Trash2 } from 'lucide-react';
import { OneThingItem } from '../../types/planner';
import { formatKoreanMonthDay } from '../../utils/dateKst';

interface OneThingWidgetProps {
  todayKst: string;
  selectedDate: string;
  oneThings: OneThingItem[];
  onUpsertOneThing: (item: OneThingItem) => void;
  onDeleteOneThing: (id: string) => void;
  onSelectDate?: (ymd: string) => void;
}

export const OneThingWidget: React.FC<OneThingWidgetProps> = ({
  todayKst,
  selectedDate,
  oneThings,
  onUpsertOneThing,
  onDeleteOneThing,
  onSelectDate,
}) => {
  const existingForDate = useMemo(
    () => oneThings.find((item) => item.date === selectedDate) ?? null,
    [oneThings, selectedDate]
  );

  const [isEditing, setIsEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');

  useEffect(() => {
    if (existingForDate) {
      setTitleDraft(existingForDate.title);
      setNoteDraft(existingForDate.note ?? '');
      setIsEditing(false);
    } else {
      setTitleDraft('');
      setNoteDraft('');
      setIsEditing(false);
    }
  }, [existingForDate, selectedDate]);

  const recentItems = useMemo(
    () =>
      [...oneThings]
        .filter((item) => item.date !== selectedDate)
        .sort((a, b) => (a.date < b.date ? 1 : -1))
        .slice(0, 4),
    [oneThings, selectedDate]
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = titleDraft.trim();
    if (!trimmed) return;

    const nowIso = new Date().toISOString();
    onUpsertOneThing({
      id: existingForDate?.id ?? `one-${selectedDate}-${Date.now()}`,
      date: selectedDate,
      title: trimmed,
      note: noteDraft.trim() || undefined,
      completed: existingForDate?.completed ?? false,
      updatedAt: nowIso,
    });
    setIsEditing(false);
  };

  const handleToggleCompleted = () => {
    if (!existingForDate) return;
    onUpsertOneThing({
      ...existingForDate,
      completed: !existingForDate.completed,
      updatedAt: new Date().toISOString(),
    });
  };

  const isToday = selectedDate === todayKst;

  return (
    <div className="planner-surface rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <Target className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            <h3 className="text-base font-bold">오늘의 원씽 (핵심 1가지)</h3>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
            {isToday ? '오늘' : formatKoreanMonthDay(selectedDate)} 가장 먼저 끝낼 단 하나의 목표
          </p>
        </div>

        {existingForDate && (
          <span
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0"
            style={
              existingForDate.completed
                ? {
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                  }
                : {
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-primary)',
                  }
            }
          >
            {existingForDate.completed ? '달성 완료' : '집중 중'}
          </span>
        )}
      </div>

      {existingForDate && !isEditing ? (
        <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-3">
          <div className="flex items-start justify-between gap-3">
            <button
              type="button"
              onClick={handleToggleCompleted}
              className="flex items-start gap-3 flex-1 min-w-0 text-left cursor-pointer"
            >
              <span
                className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                  existingForDate.completed
                    ? 'border-transparent'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                }`}
                style={
                  existingForDate.completed
                    ? {
                        backgroundColor: 'var(--accent-primary)',
                        color: 'var(--accent-contrast)',
                      }
                    : undefined
                }
              >
                {existingForDate.completed && <Check className="w-3.5 h-3.5" />}
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm sm:text-base font-bold leading-snug break-words ${
                    existingForDate.completed
                      ? 'line-through text-[var(--text-muted)]'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {existingForDate.title}
                </p>
                {existingForDate.note && (
                  <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed break-words">
                    {existingForDate.note}
                  </p>
                )}
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setTitleDraft(existingForDate.title);
                  setNoteDraft(existingForDate.note ?? '');
                  setIsEditing(true);
                }}
                aria-label="원씽 수정"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteOneThing(existingForDate.id)}
                aria-label="원씽 삭제"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-600 hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-2.5">
          <input
            type="text"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            maxLength={120}
            placeholder={`${isToday ? '오늘' : formatKoreanMonthDay(selectedDate)} 가장 중요한 단 1가지 목표`}
            aria-label="오늘의 원씽 제목"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm font-medium focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
          />
          <input
            type="text"
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            maxLength={160}
            placeholder="성공 기준 또는 짧은 메모 (선택)"
            aria-label="오늘의 원씽 메모"
            className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
          />
          <div className="flex items-center justify-end gap-2">
            {isEditing && (
              <button
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  if (existingForDate) {
                    setTitleDraft(existingForDate.title);
                    setNoteDraft(existingForDate.note ?? '');
                  }
                }}
                className="px-3 py-1.5 rounded-xl text-xs border border-[var(--border-hairline)] bg-[var(--bg-canvas)] cursor-pointer"
              >
                취소
              </button>
            )}
            <button
              type="submit"
              disabled={!titleDraft.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-40 cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{existingForDate ? '원씽 저장' : '오늘의 원씽 정하기'}</span>
            </button>
          </div>
        </form>
      )}

      {recentItems.length > 0 && (
        <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5">
          <p className="text-[11px] font-semibold text-[var(--text-muted)]">
            다른 날짜 원씽 기록
          </p>
          <div className="space-y-1">
            {recentItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectDate?.(item.date)}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--accent-primary)] text-xs text-left cursor-pointer"
              >
                <span
                  className={`truncate ${
                    item.completed
                      ? 'line-through text-[var(--text-muted)]'
                      : 'text-[var(--text-primary)] font-medium'
                  }`}
                >
                  {item.title}
                </span>
                <span className="text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                  {formatKoreanMonthDay(item.date)} · {item.completed ? '완료' : '진행'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

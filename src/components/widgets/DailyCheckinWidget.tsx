import React, { useEffect, useMemo, useState } from 'react';
import {
  BatteryLow,
  BookHeart,
  CloudRain,
  Smile,
  Sun,
  Trash2,
  Zap,
} from 'lucide-react';
import { DailyCheckinItem, MoodLevel } from '../../types/planner';
import { formatKoreanMonthDay } from '../../utils/dateKst';

interface DailyCheckinWidgetProps {
  todayKst: string;
  selectedDate: string;
  checkins: DailyCheckinItem[];
  onUpsertCheckin: (item: DailyCheckinItem) => void;
  onDeleteCheckin: (dateYmd: string) => void;
  onSelectDate?: (ymd: string) => void;
}

const MOOD_META: Array<{
  id: MoodLevel;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'calm', label: '평온', icon: Sun },
  { id: 'good', label: '좋음', icon: Smile },
  { id: 'excited', label: '활기', icon: Zap },
  { id: 'tired', label: '피곤', icon: BatteryLow },
  { id: 'stressed', label: '부담', icon: CloudRain },
];

export const DailyCheckinWidget: React.FC<DailyCheckinWidgetProps> = ({
  todayKst,
  selectedDate,
  checkins,
  onUpsertCheckin,
  onDeleteCheckin,
  onSelectDate,
}) => {
  const currentEntry = useMemo(
    () => checkins.find((c) => c.date === selectedDate) ?? null,
    [checkins, selectedDate]
  );

  const [mood, setMood] = useState<MoodLevel>('calm');
  const [energy, setEnergy] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [reflection, setReflection] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (currentEntry) {
      setMood(currentEntry.mood ?? 'calm');
      setEnergy(currentEntry.energy ?? 3);
      setReflection(currentEntry.reflection);
    } else {
      setMood('calm');
      setEnergy(3);
      setReflection('');
    }
    setSavedNotice(null);
  }, [currentEntry, selectedDate]);

  const recentCheckins = useMemo(
    () =>
      [...checkins]
        .sort((a, b) => (a.date < b.date ? 1 : -1))
        .slice(0, 7),
    [checkins]
  );

  const persistValues = (
    nextMood: MoodLevel,
    nextEnergy: 1 | 2 | 3 | 4 | 5,
    nextReflection: string,
    noticeText: string
  ) => {
    onUpsertCheckin({
      date: selectedDate,
      mood: nextMood,
      energy: nextEnergy,
      reflection: nextReflection.trim(),
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice(noticeText);
  };

  const handleSelectMood = (nextMood: MoodLevel) => {
    setMood(nextMood);
    persistValues(nextMood, energy, reflection, '기분 상태가 저장되었습니다.');
  };

  const handleSelectEnergy = (nextEnergy: 1 | 2 | 3 | 4 | 5) => {
    setEnergy(nextEnergy);
    persistValues(mood, nextEnergy, reflection, '컨디션 에너지가 저장되었습니다.');
  };

  const handleSaveReflection = (e: React.FormEvent) => {
    e.preventDefault();
    persistValues(mood, energy, reflection, '오늘의 한 줄 회고를 저장했습니다.');
  };

  const isToday = selectedDate === todayKst;

  return (
    <div className="planner-surface rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <BookHeart className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            <h3 className="text-base font-bold">기분·컨디션 &amp; 하루 한 줄 회고</h3>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
            {isToday ? '오늘' : formatKoreanMonthDay(selectedDate)}의 마음과 에너지를 기록합니다.
          </p>
        </div>

        {currentEntry && (
          <button
            type="button"
            onClick={() => onDeleteCheckin(currentEntry.date)}
            aria-label="선택한 날짜 체크인 기록 삭제"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-600 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Mood Picker */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[var(--text-secondary)]">오늘 기분</p>
        <div className="grid grid-cols-5 gap-1.5">
          {MOOD_META.map((item) => {
            const Icon = item.icon;
            const isRecorded = Boolean(currentEntry && currentEntry.mood === item.id);
            const active = isRecorded || (!currentEntry && mood === item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectMood(item.id)}
                aria-pressed={isRecorded}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border text-xs transition-colors cursor-pointer ${
                  isRecorded
                    ? 'border-transparent font-bold'
                    : active
                    ? 'border-[var(--accent-primary)]/50 bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
                style={
                  isRecorded
                    ? {
                        backgroundColor: 'var(--accent-primary)',
                        color: 'var(--accent-contrast)',
                      }
                    : undefined
                }
              >
                <Icon className="w-4 h-4" />
                <span className="text-[11px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Energy / Condition Level 1~5 */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--text-secondary)]">컨디션 에너지</span>
          <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
            {currentEntry && currentEntry.energy
              ? `${currentEntry.energy} / 5`
              : `선택 시 저장 (${energy}/5)`}
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {([1, 2, 3, 4, 5] as const).map((lv) => {
            const filled = lv <= energy;
            return (
              <button
                key={lv}
                type="button"
                onClick={() => handleSelectEnergy(lv)}
                aria-label={`컨디션 에너지 ${lv}단계`}
                className={`py-1.5 rounded-lg border text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                  filled
                    ? 'border-transparent'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                }`}
                style={
                  filled
                    ? {
                        backgroundColor: currentEntry
                          ? 'var(--accent-soft)'
                          : 'var(--bg-subtle)',
                        color: currentEntry
                          ? 'var(--accent-primary)'
                          : 'var(--text-secondary)',
                      }
                    : undefined
                }
              >
                {lv}
              </button>
            );
          })}
        </div>
      </div>

      {/* One-line Reflection */}
      <form onSubmit={handleSaveReflection} className="space-y-2">
        <label className="block text-xs font-semibold text-[var(--text-secondary)]">
          하루 한 줄 회고
        </label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={reflection}
            onChange={(e) => {
              setReflection(e.target.value);
              if (savedNotice) setSavedNotice(null);
            }}
            maxLength={160}
            placeholder="오늘 잘한 점, 고마운 점, 내일을 위한 한 줄..."
            aria-label="하루 한 줄 회고 입력"
            className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
            }}
          >
            저장
          </button>
        </div>
        {savedNotice && (
          <p className="text-[11px] font-medium text-[var(--accent-primary)]">
            {savedNotice}
          </p>
        )}
      </form>

      {/* Recent Reflections Log */}
      {recentCheckins.length > 0 && (
        <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5 max-h-40 overflow-y-auto pr-1">
          <p className="text-[11px] font-semibold text-[var(--text-muted)]">
            최근 기록 ({recentCheckins.length})
          </p>
          {recentCheckins.map((item) => {
            const m = MOOD_META.find((x) => x.id === item.mood);
            const tag = [
              m ? m.label : null,
              typeof item.energy === 'number' ? String(item.energy) : null,
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <button
                key={item.date}
                type="button"
                onClick={() => onSelectDate?.(item.date)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs text-left cursor-pointer ${
                  item.date === selectedDate
                    ? 'border-[var(--accent-primary)] bg-[var(--bg-canvas)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70'
                }`}
              >
                <span className="truncate text-[var(--text-primary)]">
                  {tag && (
                    <strong className="font-semibold text-[var(--accent-primary)] mr-1.5">
                      {tag}
                    </strong>
                  )}
                  {item.reflection || '(회고 문구 없음)'}
                </span>
                <span className="text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                  {formatKoreanMonthDay(item.date)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

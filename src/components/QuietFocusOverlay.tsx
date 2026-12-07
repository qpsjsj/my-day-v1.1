import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FocusEntry } from '../types/planner';

interface QuietFocusOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  plannerId: string;
  todayKst: string;
  focusEntries: FocusEntry[];
  oneThingTitle?: string;
  onAddEntry: (entry: FocusEntry) => void;
  onUpdateEntry: (entry: FocusEntry) => void;
}

interface QuietSessionRuntime {
  selectedEntryId: string | null;
  customSubject: string;
  targetMinutes: number;
  elapsedSeconds: number;
  isRunning: boolean;
  lastTickEpochMs: number;
  soundOn: boolean;
}

function getQuietStorageKey(plannerId: string): string {
  return `myday_quiet_focus_v1_${plannerId || 'default'}`;
}

function loadQuietRuntime(plannerId: string): QuietSessionRuntime {
  const fallback: QuietSessionRuntime = {
    selectedEntryId: null,
    customSubject: '',
    targetMinutes: 25,
    elapsedSeconds: 0,
    isRunning: false,
    lastTickEpochMs: Date.now(),
    soundOn: true,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(getQuietStorageKey(plannerId));
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<QuietSessionRuntime>;
    const wasRunning = Boolean(p.isRunning);
    const savedLast =
      typeof p.lastTickEpochMs === 'number' && p.lastTickEpochMs > 0
        ? p.lastTickEpochMs
        : Date.now();
    const extraSec = wasRunning
      ? Math.max(0, Math.floor((Date.now() - savedLast) / 1000))
      : 0;
    const targetMins =
      typeof p.targetMinutes === 'number' && p.targetMinutes >= 1
        ? Math.floor(p.targetMinutes)
        : 25;
    return {
      selectedEntryId: typeof p.selectedEntryId === 'string' ? p.selectedEntryId : null,
      customSubject: typeof p.customSubject === 'string' ? p.customSubject : '',
      targetMinutes: targetMins,
      elapsedSeconds:
        typeof p.elapsedSeconds === 'number' && p.elapsedSeconds >= 0
          ? Math.floor(p.elapsedSeconds) + extraSec
          : extraSec,
      isRunning: wasRunning,
      lastTickEpochMs: Date.now(),
      soundOn: typeof p.soundOn === 'boolean' ? p.soundOn : true,
    };
  } catch {
    return fallback;
  }
}

function formatHms(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function playSoftEndChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.16;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.06, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.46);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

export const QuietFocusOverlay: React.FC<QuietFocusOverlayProps> = ({
  isOpen,
  onClose,
  plannerId,
  todayKst,
  focusEntries,
  oneThingTitle,
  onAddEntry,
  onUpdateEntry,
}) => {
  const [runtime, setRuntime] = useState<QuietSessionRuntime>(() =>
    loadQuietRuntime(plannerId)
  );
  const [notice, setNotice] = useState<string | null>(null);
  const chimePlayedRef = useRef(false);

  useEffect(() => {
    setRuntime(loadQuietRuntime(plannerId));
  }, [plannerId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(getQuietStorageKey(plannerId), JSON.stringify(runtime));
    } catch {
      // Ignore quota failure
    }
  }, [plannerId, runtime]);

  const pendingStudyEntries = useMemo(
    () =>
      focusEntries.filter(
        (e) => e.entryType !== 'break' && e.status !== 'completed'
      ),
    [focusEntries]
  );

  const selectedEntry = useMemo(
    () =>
      runtime.selectedEntryId
        ? pendingStudyEntries.find((e) => e.id === runtime.selectedEntryId) ?? null
        : null,
    [pendingStudyEntries, runtime.selectedEntryId]
  );

  useEffect(() => {
    if (!runtime.isRunning) return;
    const interval = window.setInterval(() => {
      setRuntime((prev) => {
        if (!prev.isRunning) return prev;
        const now = Date.now();
        const delta = Math.max(1, Math.floor((now - prev.lastTickEpochMs) / 1000));
        return {
          ...prev,
          elapsedSeconds: prev.elapsedSeconds + delta,
          lastTickEpochMs: now,
        };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [runtime.isRunning]);

  const targetSeconds = Math.max(60, runtime.targetMinutes * 60);
  const remainingSeconds = Math.max(0, targetSeconds - runtime.elapsedSeconds);
  const progressPct = Math.min(
    100,
    Math.round((runtime.elapsedSeconds / targetSeconds) * 100)
  );

  useEffect(() => {
    if (
      runtime.isRunning &&
      runtime.elapsedSeconds >= targetSeconds &&
      !chimePlayedRef.current
    ) {
      chimePlayedRef.current = true;
      if (runtime.soundOn) {
        playSoftEndChime();
      }
      setNotice('목표 집중 시간에 도달했습니다. 기록을 저장하거나 계속 집중할 수 있습니다.');
    }
  }, [runtime.isRunning, runtime.elapsedSeconds, targetSeconds, runtime.soundOn]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeLabel =
    selectedEntry?.subject ||
    runtime.customSubject.trim() ||
    oneThingTitle ||
    '조용한 집중 세션';

  const handleCommitAndClose = () => {
    if (runtime.elapsedSeconds >= 10) {
      if (selectedEntry) {
        const prevActualSec =
          typeof selectedEntry.actualSeconds === 'number'
            ? selectedEntry.actualSeconds
            : selectedEntry.actualMinutes * 60;
        const nextActualSec = prevActualSec + runtime.elapsedSeconds;
        onUpdateEntry({
          ...selectedEntry,
          actualSeconds: nextActualSec,
          actualMinutes: Math.max(1, Math.round(nextActualSec / 60)),
        });
      } else {
        onAddEntry({
          id: `foc-quiet-${Date.now()}`,
          subject: activeLabel,
          targetMinutes: runtime.targetMinutes,
          actualMinutes: Math.max(1, Math.round(runtime.elapsedSeconds / 60)),
          targetSeconds,
          actualSeconds: runtime.elapsedSeconds,
          date: todayKst,
          entryType: 'study',
          status: 'completed',
          completedAt: new Date().toISOString(),
        });
      }
    }

    chimePlayedRef.current = false;
    setNotice(null);
    setRuntime((prev) => ({
      ...prev,
      elapsedSeconds: 0,
      isRunning: false,
      lastTickEpochMs: Date.now(),
    }));
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="조용한 집중 모드"
      className="fixed inset-0 z-50 bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col justify-between p-5 sm:p-8 overflow-y-auto"
    >
      {/* Top Bar */}
      <div className="max-w-3xl w-full mx-auto flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[var(--accent-primary)]">
            HARUON.하루온 · 조용한 집중 모드
          </p>
          {oneThingTitle && (
            <p className="text-xs text-[var(--text-muted)] mt-0.5 inline-flex items-center gap-1">
              <Target className="w-3 h-3 text-[var(--accent-primary)]" />
              <span>오늘의 원씽: {oneThingTitle}</span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setRuntime((prev) => ({ ...prev, soundOn: !prev.soundOn }))
            }
            aria-label={runtime.soundOn ? '완료 알림음 끄기' : '완료 알림음 켜기'}
            className="p-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] cursor-pointer"
          >
            {runtime.soundOn ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>플래너로 돌아가기</span>
          </button>
        </div>
      </div>

      {/* Center Minimal Timer */}
      <div className="max-w-xl w-full mx-auto my-auto py-8 text-center space-y-6">
        <div className="space-y-2">
          <p className="text-xs text-[var(--text-muted)]">현재 집중 주제</p>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight break-words">
            {activeLabel}
          </h2>
        </div>

        <div className="planner-surface rounded-3xl p-8 sm:p-10 space-y-5 border border-[var(--border-hairline)]">
          <p className="text-5xl sm:text-6xl font-bold tracking-tight tabular-nums">
            {formatHms(remainingSeconds)}
          </p>
          <p className="text-xs text-[var(--text-muted)] tabular-nums">
            실제 집중 {formatHms(runtime.elapsedSeconds)} · 목표 {runtime.targetMinutes}분 (
            {progressPct}%)
          </p>
          <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${progressPct}%`,
                backgroundColor: 'var(--accent-primary)',
              }}
            />
          </div>

          {notice && (
            <p className="text-xs font-semibold text-[var(--accent-primary)]">{notice}</p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setNotice(null);
                setRuntime((prev) => ({
                  ...prev,
                  isRunning: !prev.isRunning,
                  lastTickEpochMs: Date.now(),
                }));
              }}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
              }}
            >
              {runtime.isRunning ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>일시정지</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>{runtime.elapsedSeconds > 0 ? '계속 집중' : '집중 시작'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCommitAndClose}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-[var(--accent-primary)]" />
              <span>집중 기록 저장</span>
            </button>

            <button
              type="button"
              onClick={() => {
                chimePlayedRef.current = false;
                setNotice(null);
                setRuntime((prev) => ({
                  ...prev,
                  elapsedSeconds: 0,
                  isRunning: false,
                  lastTickEpochMs: Date.now(),
                }));
              }}
              aria-label="타이머 초기화"
              className="p-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Subject & Target Configuration */}
        <div className="planner-surface rounded-2xl p-4 space-y-3 text-left">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="block font-semibold text-[var(--text-secondary)] mb-1">
                공부 목록 연결 또는 직접 입력
              </label>
              <select
                value={runtime.selectedEntryId || '__custom__'}
                onChange={(e) => {
                  const val = e.target.value;
                  setRuntime((prev) => ({
                    ...prev,
                    selectedEntryId: val === '__custom__' ? null : val,
                  }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
              >
                <option value="__custom__">직접 주제 입력</option>
                {pendingStudyEntries.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.subject}
                  </option>
                ))}
              </select>
            </div>

            {!selectedEntry && (
              <div>
                <label className="block font-semibold text-[var(--text-secondary)] mb-1">
                  집중 주제
                </label>
                <input
                  type="text"
                  value={runtime.customSubject}
                  onChange={(e) =>
                    setRuntime((prev) => ({ ...prev, customSubject: e.target.value }))
                  }
                  placeholder={oneThingTitle || '예: 기획서 초안 작성'}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--text-secondary)]">목표 시간</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[15, 25, 45, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    chimePlayedRef.current = false;
                    setRuntime((prev) => ({ ...prev, targetMinutes: m }));
                  }}
                  className={`px-2.5 py-1 rounded-lg border tabular-nums cursor-pointer ${
                    runtime.targetMinutes === m
                      ? 'border-transparent font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                  }`}
                  style={
                    runtime.targetMinutes === m
                      ? {
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--accent-contrast)',
                        }
                      : undefined
                  }
                >
                  {m}분
                </button>
              ))}
              <input
                type="number"
                min={1}
                value={runtime.targetMinutes}
                onChange={(e) => {
                  chimePlayedRef.current = false;
                  setRuntime((prev) => ({
                    ...prev,
                    targetMinutes: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                  }));
                }}
                aria-label="집중 목표 시간(분)"
                className="w-16 px-2 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] tabular-nums"
              />
              <span className="text-[var(--text-muted)]">분</span>
            </div>
          </div>
        </div>
      </div>

      <p className="text-center text-[11px] text-[var(--text-muted)]">
        새로고침해도 진행 중인 집중 시간이 유지되며, ‘집중 기록 저장’ 시 대시보드 요약에 반영됩니다. (Esc로 나가기)
      </p>
    </div>
  );
};

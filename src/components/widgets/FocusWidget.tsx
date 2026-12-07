import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BellRing,
  CheckCircle2,
  Clock,
  Coffee,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { FocusEntry } from '../../types/planner';

interface FocusWidgetProps {
  plannerId?: string;
  todayKst: string;
  entries: FocusEntry[];
  onAddEntry: (entry: FocusEntry) => void;
  onUpdateEntry: (entry: FocusEntry) => void;
  onAddMinutes?: (id: string, minutes: number) => void;
  onReorderStudyEntries?: (orderedStudyIds: string[]) => void;
  onDeleteEntry: (id: string) => void;
  onOpenQuietFocus?: () => void;
}

interface PersistedFocusRuntime {
  phase: 'study' | 'break';
  activeEntryId: string | null;
  isRunning: boolean;
  lastTickEpochMs: number;
  breakElapsedSeconds: number;
  breakTargetSeconds: number;
  studyHoursInput: number;
  studyMinutesInput: number;
  breakHoursInput: number;
  breakMinutesInput: number;
  addAdjustMinutes: number;
  subAdjustMinutes: number;
  autoStartBreak: boolean;
  autoStartNextStudy: boolean;
}

const DEFAULT_RUNTIME: PersistedFocusRuntime = {
  phase: 'study',
  activeEntryId: null,
  isRunning: false,
  lastTickEpochMs: Date.now(),
  breakElapsedSeconds: 0,
  breakTargetSeconds: 10 * 60,
  studyHoursInput: 1,
  studyMinutesInput: 0,
  breakHoursInput: 0,
  breakMinutesInput: 10,
  addAdjustMinutes: 10,
  subAdjustMinutes: 5,
  autoStartBreak: true,
  autoStartNextStudy: true,
};

function getRuntimeStorageKey(plannerId: string): string {
  return `myday_focus_runtime_v2_${plannerId || 'default'}`;
}

function getEntryType(entry: FocusEntry): 'study' | 'break' {
  return entry.entryType === 'break' ? 'break' : 'study';
}

function getEntryStatus(entry: FocusEntry): 'pending' | 'active' | 'completed' {
  if (entry.status === 'completed') return 'completed';
  if (entry.status === 'active') return 'active';
  return 'pending';
}

function getTargetSeconds(entry: FocusEntry): number {
  if (typeof entry.targetSeconds === 'number' && entry.targetSeconds > 0) {
    return Math.round(entry.targetSeconds);
  }
  return Math.max(60, Math.round((entry.targetMinutes || 1) * 60));
}

function getActualSeconds(entry: FocusEntry): number {
  if (typeof entry.actualSeconds === 'number' && entry.actualSeconds >= 0) {
    return Math.round(entry.actualSeconds);
  }
  return Math.max(0, Math.round((entry.actualMinutes || 0) * 60));
}

function formatHms(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatKoreanDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0 && m > 0) return `${h}시간 ${m}분`;
  if (h > 0) return `${h}시간`;
  if (m > 0) return `${m}분`;
  return `${s}초`;
}

function playGentleChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  } catch {
    // Ignore audio context restrictions cleanly
  }
}

function loadPersistedRuntime(plannerId: string): PersistedFocusRuntime {
  if (typeof window === 'undefined') return DEFAULT_RUNTIME;
  try {
    const raw = window.localStorage.getItem(getRuntimeStorageKey(plannerId));
    if (!raw) return DEFAULT_RUNTIME;
    const parsed = JSON.parse(raw) as Partial<PersistedFocusRuntime>;
    return {
      phase: parsed.phase === 'break' ? 'break' : 'study',
      activeEntryId: typeof parsed.activeEntryId === 'string' ? parsed.activeEntryId : null,
      isRunning: Boolean(parsed.isRunning),
      lastTickEpochMs:
        typeof parsed.lastTickEpochMs === 'number' && parsed.lastTickEpochMs > 0
          ? parsed.lastTickEpochMs
          : Date.now(),
      breakElapsedSeconds:
        typeof parsed.breakElapsedSeconds === 'number' && parsed.breakElapsedSeconds >= 0
          ? Math.floor(parsed.breakElapsedSeconds)
          : 0,
      breakTargetSeconds:
        typeof parsed.breakTargetSeconds === 'number' && parsed.breakTargetSeconds >= 60
          ? Math.floor(parsed.breakTargetSeconds)
          : DEFAULT_RUNTIME.breakTargetSeconds,
      studyHoursInput:
        typeof parsed.studyHoursInput === 'number' && parsed.studyHoursInput >= 0
          ? Math.floor(parsed.studyHoursInput)
          : 1,
      studyMinutesInput:
        typeof parsed.studyMinutesInput === 'number' && parsed.studyMinutesInput >= 0
          ? Math.floor(parsed.studyMinutesInput)
          : 0,
      breakHoursInput:
        typeof parsed.breakHoursInput === 'number' && parsed.breakHoursInput >= 0
          ? Math.floor(parsed.breakHoursInput)
          : 0,
      breakMinutesInput:
        typeof parsed.breakMinutesInput === 'number' && parsed.breakMinutesInput >= 0
          ? Math.floor(parsed.breakMinutesInput)
          : 10,
      addAdjustMinutes:
        typeof parsed.addAdjustMinutes === 'number' && parsed.addAdjustMinutes >= 1
          ? Math.floor(parsed.addAdjustMinutes)
          : 10,
      subAdjustMinutes:
        typeof parsed.subAdjustMinutes === 'number' && parsed.subAdjustMinutes >= 1
          ? Math.floor(parsed.subAdjustMinutes)
          : 5,
      autoStartBreak:
        typeof parsed.autoStartBreak === 'boolean' ? parsed.autoStartBreak : true,
      autoStartNextStudy:
        typeof parsed.autoStartNextStudy === 'boolean' ? parsed.autoStartNextStudy : true,
    };
  } catch {
    return DEFAULT_RUNTIME;
  }
}

export const FocusWidget: React.FC<FocusWidgetProps> = ({
  plannerId = 'default',
  todayKst,
  entries,
  onAddEntry,
  onUpdateEntry,
  onReorderStudyEntries,
  onDeleteEntry,
  onOpenQuietFocus,
}) => {
  const [subject, setSubject] = useState('');
  const [runtime, setRuntime] = useState<PersistedFocusRuntime>(() =>
    loadPersistedRuntime(plannerId)
  );
  const [recordsTab, setRecordsTab] = useState<'queue' | 'completed_study' | 'breaks'>('queue');
  const [completionNotice, setCompletionNotice] = useState<string | null>(null);

  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  const runtimeRef = useRef(runtime);
  runtimeRef.current = runtime;
  const catchupAppliedRef = useRef<string | null>(null);

  // Separate pending study queue, completed study records, and break records
  const pendingStudyQueue = useMemo(
    () =>
      entries.filter(
        (e) => getEntryType(e) === 'study' && getEntryStatus(e) !== 'completed'
      ),
    [entries]
  );

  const completedStudyRecords = useMemo(
    () =>
      [...entries]
        .filter((e) => getEntryType(e) === 'study' && getEntryStatus(e) === 'completed')
        .sort((a, b) => ((a.completedAt || a.date) < (b.completedAt || b.date) ? 1 : -1)),
    [entries]
  );

  const breakRecords = useMemo(
    () =>
      [...entries]
        .filter((e) => getEntryType(e) === 'break')
        .sort((a, b) => ((a.completedAt || a.date) < (b.completedAt || b.date) ? 1 : -1)),
    [entries]
  );

  // Totals separating Study vs Break time
  const studyTotalSeconds = useMemo(
    () =>
      entries
        .filter((e) => getEntryType(e) === 'study')
        .reduce((sum, e) => sum + getActualSeconds(e), 0),
    [entries]
  );

  const breakTotalSeconds = useMemo(
    () =>
      entries
        .filter((e) => getEntryType(e) === 'break')
        .reduce((sum, e) => sum + getActualSeconds(e), 0) +
      (runtime.phase === 'break' ? runtime.breakElapsedSeconds : 0),
    [entries, runtime.phase, runtime.breakElapsedSeconds]
  );

  const activeStudyEntry = useMemo(() => {
    if (runtime.activeEntryId) {
      const found = pendingStudyQueue.find((e) => e.id === runtime.activeEntryId);
      if (found) return found;
    }
    return pendingStudyQueue[0] ?? null;
  }, [pendingStudyQueue, runtime.activeEntryId]);

  // Persist runtime state in localStorage keyed by plannerId
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        getRuntimeStorageKey(plannerId),
        JSON.stringify(runtime)
      );
    } catch {
      // Ignore quota errors
    }
  }, [plannerId, runtime]);

  // Reload runtime cleanly when switching planners
  useEffect(() => {
    catchupAppliedRef.current = null;
    setRuntime(loadPersistedRuntime(plannerId));
  }, [plannerId]);

  const recordCompletedBreak = useCallback(
    (elapsedSec: number, targetSec: number) => {
      if (elapsedSec <= 0) return;
      onAddEntry({
        id: `foc-brk-${Date.now()}`,
        subject: '휴식',
        targetMinutes: Math.max(1, Math.round(targetSec / 60)),
        actualMinutes: Math.max(1, Math.round(elapsedSec / 60)),
        targetSeconds: targetSec,
        actualSeconds: elapsedSec,
        date: todayKst,
        entryType: 'break',
        status: 'completed',
        completedAt: new Date().toISOString(),
      });
    },
    [onAddEntry, todayKst]
  );

  // Advance timer by deltaSec (used by 1s interval AND refresh catch-up)
  const advanceTimerBySeconds = useCallback(
    (deltaSec: number) => {
      if (deltaSec <= 0) return;
      const curRuntime = runtimeRef.current;
      if (!curRuntime.isRunning) return;

      let remainingDelta = deltaSec;
      let nextPhase = curRuntime.phase;
      let nextActiveId = curRuntime.activeEntryId;
      let nextIsRunning: boolean = curRuntime.isRunning;
      let nextBreakElapsed = curRuntime.breakElapsedSeconds;
      const breakTarget = Math.max(60, curRuntime.breakTargetSeconds);

      let workingEntries = [...entriesRef.current];
      const updatedEntriesMap = new Map<string, FocusEntry>();
      let completedAllStudies = false;

      const getPendingQueueFromWorking = () =>
        workingEntries.filter(
          (e) => getEntryType(e) === 'study' && getEntryStatus(e) !== 'completed'
        );

      let safetyGuard = 0;
      while (remainingDelta > 0 && nextIsRunning && safetyGuard < 20) {
        safetyGuard += 1;
        if (nextPhase === 'study') {
          const pending = getPendingQueueFromWorking();
          const currentItem =
            (nextActiveId ? pending.find((e) => e.id === nextActiveId) : undefined) ??
            pending[0];

          if (!currentItem) {
            nextIsRunning = false;
            nextActiveId = null;
            break;
          }

          nextActiveId = currentItem.id;
          const targetSec = getTargetSeconds(currentItem);
          const actualSec = getActualSeconds(currentItem);
          const neededSec = Math.max(0, targetSec - actualSec);

          if (neededSec === 0 || remainingDelta >= neededSec) {
            // Study item reached its target!
            const finalActualSec = actualSec + neededSec;
            remainingDelta -= neededSec;

            const finishedEntry: FocusEntry = {
              ...currentItem,
              entryType: 'study',
              status: 'completed',
              targetSeconds: targetSec,
              targetMinutes: Math.max(1, Math.round(targetSec / 60)),
              actualSeconds: finalActualSec,
              actualMinutes: Math.max(1, Math.round(finalActualSec / 60)),
              completedAt: new Date().toISOString(),
            };
            workingEntries = workingEntries.map((e) =>
              e.id === finishedEntry.id ? finishedEntry : e
            );
            updatedEntriesMap.set(finishedEntry.id, finishedEntry);

            const leftQueue = getPendingQueueFromWorking();
            if (leftQueue.length === 0) {
              // All study items completed!
              nextIsRunning = false;
              nextActiveId = null;
              completedAllStudies = true;
              break;
            } else {
              nextActiveId = leftQueue[0].id;
              if (curRuntime.autoStartBreak && breakTarget > 0) {
                nextPhase = 'break';
                nextBreakElapsed = 0;
              } else if (curRuntime.autoStartNextStudy) {
                nextPhase = 'study';
              } else {
                nextIsRunning = false;
                break;
              }
            }
          } else {
            // Accumulate study time without completing yet
            const nextActualSec = actualSec + remainingDelta;
            remainingDelta = 0;
            const progressedEntry: FocusEntry = {
              ...currentItem,
              entryType: 'study',
              status: 'active',
              targetSeconds: targetSec,
              targetMinutes: Math.max(1, Math.round(targetSec / 60)),
              actualSeconds: nextActualSec,
              actualMinutes: Math.floor(nextActualSec / 60),
            };
            workingEntries = workingEntries.map((e) =>
              e.id === progressedEntry.id ? progressedEntry : e
            );
            updatedEntriesMap.set(progressedEntry.id, progressedEntry);
          }
        } else {
          // Break phase
          const neededBreakSec = Math.max(0, breakTarget - nextBreakElapsed);
          if (remainingDelta >= neededBreakSec) {
            const finalBreakSec = nextBreakElapsed + neededBreakSec;
            remainingDelta -= neededBreakSec;
            recordCompletedBreak(finalBreakSec, breakTarget);
            nextBreakElapsed = 0;

            const leftQueue = getPendingQueueFromWorking();
            if (leftQueue.length > 0 && curRuntime.autoStartNextStudy) {
              nextPhase = 'study';
              nextActiveId = leftQueue[0].id;
            } else {
              nextPhase = 'study';
              nextIsRunning = false;
              if (leftQueue.length === 0) {
                completedAllStudies = true;
              }
              break;
            }
          } else {
            nextBreakElapsed += remainingDelta;
            remainingDelta = 0;
          }
        }
      }

      updatedEntriesMap.forEach((updated) => {
        onUpdateEntry(updated);
      });

      if (completedAllStudies) {
        playGentleChime();
        setCompletionNotice('모든 공부를 완료했습니다! 완료된 기록은 아래 완료 탭에 보존되었습니다.');
      }

      setRuntime((prev) => ({
        ...prev,
        phase: nextPhase,
        activeEntryId: nextActiveId,
        isRunning: nextIsRunning,
        lastTickEpochMs: Date.now(),
        breakElapsedSeconds: nextBreakElapsed,
      }));
    },
    [onUpdateEntry, recordCompletedBreak]
  );

  // On mount / planner switch, catch up elapsed wall-clock seconds if timer was running before refresh
  useEffect(() => {
    if (catchupAppliedRef.current === plannerId) return;
    catchupAppliedRef.current = plannerId;
    if (runtime.isRunning) {
      const elapsedSinceSave = Math.floor((Date.now() - runtime.lastTickEpochMs) / 1000);
      if (elapsedSinceSave > 0) {
        advanceTimerBySeconds(elapsedSinceSave);
      }
    }
  }, [plannerId, runtime.isRunning, runtime.lastTickEpochMs, advanceTimerBySeconds]);

  // 1-second live wall-clock interval
  useEffect(() => {
    if (!runtime.isRunning) return;
    const interval = window.setInterval(() => {
      const now = Date.now();
      const delta = Math.floor((now - runtimeRef.current.lastTickEpochMs) / 1000);
      if (delta >= 1) {
        advanceTimerBySeconds(delta);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [runtime.isRunning, advanceTimerBySeconds]);

  // Add unlimited study item (hours + minutes)
  const handleAddStudyEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = subject.trim();
    const hrs = Math.max(0, Math.floor(Number(runtime.studyHoursInput) || 0));
    const mins = Math.max(0, Math.floor(Number(runtime.studyMinutesInput) || 0));
    const totalMinutes = hrs * 60 + mins;
    if (!trimmed || totalMinutes < 1) return;

    const newEntry: FocusEntry = {
      id: `foc-${Date.now()}`,
      subject: trimmed,
      targetMinutes: totalMinutes,
      actualMinutes: 0,
      targetSeconds: totalMinutes * 60,
      actualSeconds: 0,
      date: todayKst,
      entryType: 'study',
      status: 'pending',
    };
    onAddEntry(newEntry);
    setSubject('');
    setCompletionNotice(null);
    if (!runtime.activeEntryId) {
      setRuntime((prev) => ({ ...prev, activeEntryId: newEntry.id }));
    }
  };

  // Update study target inputs in runtime
  const updateStudyInputs = (hours: number, minutes: number) => {
    setRuntime((prev) => ({
      ...prev,
      studyHoursInput: Math.max(0, Math.floor(hours || 0)),
      studyMinutesInput: Math.max(0, Math.floor(minutes || 0)),
    }));
  };

  // Update break target directly via hours + minutes inputs (unlimited)
  const updateBreakInputs = (hours: number, minutes: number) => {
    const safeH = Math.max(0, Math.floor(hours || 0));
    const safeM = Math.max(0, Math.floor(minutes || 0));
    const totalSec = Math.max(60, (safeH * 60 + safeM) * 60);
    setRuntime((prev) => ({
      ...prev,
      breakHoursInput: safeH,
      breakMinutesInput: safeM,
      breakTargetSeconds: totalSec,
    }));
  };

  // Adjust study entry target time (separate from actualSeconds!)
  const adjustStudyTargetMinutes = (entry: FocusEntry, deltaMinutes: number) => {
    const currentTargetSec = getTargetSeconds(entry);
    const nextTargetSec = Math.max(60, currentTargetSec + deltaMinutes * 60);
    const actualSec = getActualSeconds(entry);
    const nextMinutes = Math.max(1, Math.round(nextTargetSec / 60));

    onUpdateEntry({
      ...entry,
      targetSeconds: nextTargetSec,
      targetMinutes: nextMinutes,
      // Explicitly keep actualSeconds / actualMinutes separated & untouched
      actualSeconds: actualSec,
      actualMinutes: Math.floor(actualSec / 60),
    });
  };

  // Adjust break timer target time (+N or -M minutes)
  const adjustBreakTargetMinutes = (deltaMinutes: number) => {
    setRuntime((prev) => {
      const nextSec = Math.max(60, prev.breakTargetSeconds + deltaMinutes * 60);
      const totalMins = Math.round(nextSec / 60);
      return {
        ...prev,
        breakTargetSeconds: nextSec,
        breakHoursInput: Math.floor(totalMins / 60),
        breakMinutesInput: totalMins % 60,
      };
    });
  };

  // Toggle Play/Pause on synchronized Study or Break timer
  const handleToggleMainTimer = () => {
    if (runtime.phase === 'break') {
      setRuntime((prev) => ({
        ...prev,
        isRunning: !prev.isRunning,
        lastTickEpochMs: Date.now(),
      }));
      return;
    }

    const targetItem = activeStudyEntry;
    if (!targetItem) return;
    setCompletionNotice(null);
    setRuntime((prev) => ({
      ...prev,
      phase: 'study',
      activeEntryId: targetItem.id,
      isRunning: prev.activeEntryId === targetItem.id ? !prev.isRunning : true,
      lastTickEpochMs: Date.now(),
    }));
  };

  // Triggered from a queue item row — stays 100% synced with Main Timer
  const handleToggleQueueItem = (entry: FocusEntry) => {
    setCompletionNotice(null);
    const isThisActive =
      runtime.phase === 'study' && activeStudyEntry?.id === entry.id;

    if (isThisActive) {
      setRuntime((prev) => ({
        ...prev,
        activeEntryId: entry.id,
        isRunning: !prev.isRunning,
        lastTickEpochMs: Date.now(),
      }));
    } else {
      setRuntime((prev) => ({
        ...prev,
        phase: 'study',
        activeEntryId: entry.id,
        isRunning: true,
        lastTickEpochMs: Date.now(),
      }));
    }
  };

  // Complete a study entry manually or mark done, preserving actual studied time
  const handleFinishStudyEntry = (entry: FocusEntry) => {
    const actualSec = getActualSeconds(entry);
    const targetSec = getTargetSeconds(entry);
    const completedEntry: FocusEntry = {
      ...entry,
      entryType: 'study',
      status: 'completed',
      targetSeconds: targetSec,
      targetMinutes: Math.max(1, Math.round(targetSec / 60)),
      actualSeconds: actualSec,
      actualMinutes: Math.round(actualSec / 60),
      completedAt: new Date().toISOString(),
    };
    onUpdateEntry(completedEntry);

    const remaining = pendingStudyQueue.filter((e) => e.id !== entry.id);
    if (remaining.length === 0) {
      playGentleChime();
      setCompletionNotice('모든 공부를 완료했습니다! 완료된 기록은 아래 완료 탭에 보존되었습니다.');
      setRuntime((prev) => ({
        ...prev,
        phase: 'study',
        activeEntryId: null,
        isRunning: false,
      }));
    } else if (runtime.autoStartBreak && runtime.breakTargetSeconds > 0) {
      setRuntime((prev) => ({
        ...prev,
        phase: 'break',
        activeEntryId: remaining[0].id,
        isRunning: true,
        breakElapsedSeconds: 0,
        lastTickEpochMs: Date.now(),
      }));
    } else {
      setRuntime((prev) => ({
        ...prev,
        phase: 'study',
        activeEntryId: remaining[0].id,
        isRunning: prev.autoStartNextStudy && prev.isRunning,
        lastTickEpochMs: Date.now(),
      }));
    }
  };

  const handleFinishBreakNow = () => {
    if (runtime.breakElapsedSeconds > 0) {
      recordCompletedBreak(runtime.breakElapsedSeconds, runtime.breakTargetSeconds);
    }
    const nextItem = pendingStudyQueue[0] ?? null;
    if (!nextItem) {
      playGentleChime();
      setCompletionNotice('휴식을 마쳤으며 예정된 모든 공부가 완료되었습니다.');
      setRuntime((prev) => ({
        ...prev,
        phase: 'study',
        activeEntryId: null,
        isRunning: false,
        breakElapsedSeconds: 0,
      }));
      return;
    }
    setRuntime((prev) => ({
      ...prev,
      phase: 'study',
      activeEntryId: nextItem.id,
      isRunning: prev.autoStartNextStudy,
      breakElapsedSeconds: 0,
      lastTickEpochMs: Date.now(),
    }));
  };

  const handleMoveQueueItem = (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= pendingStudyQueue.length) return;
    const ids = pendingStudyQueue.map((e) => e.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(targetIdx, 0, moved);
    if (onReorderStudyEntries) {
      onReorderStudyEntries(ids);
    }
  };

  // Display values for Main Timer HUD
  const isBreakPhase = runtime.phase === 'break';
  const mainTargetSec = isBreakPhase
    ? runtime.breakTargetSeconds
    : activeStudyEntry
    ? getTargetSeconds(activeStudyEntry)
    : Math.max(60, (runtime.studyHoursInput * 60 + runtime.studyMinutesInput) * 60);
  const mainActualSec = isBreakPhase
    ? runtime.breakElapsedSeconds
    : activeStudyEntry
    ? getActualSeconds(activeStudyEntry)
    : 0;
  const mainRemainingSec = Math.max(0, mainTargetSec - mainActualSec);
  const mainProgressPct = Math.min(
    100,
    Math.round((mainActualSec / Math.max(1, mainTargetSec)) * 100)
  );

  const safeAddDelta = Math.max(1, Math.floor(Number(runtime.addAdjustMinutes) || 1));
  const safeSubDelta = Math.max(1, Math.floor(Number(runtime.subAdjustMinutes) || 1));

  return (
    <div className="planner-surface rounded-2xl p-5 flex flex-col gap-4">
      {/* Header + Separate Study vs Break Summary */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold">공부 · 휴식 타이머</h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            목표 시간 제한 없이 공부 목록을 순서대로 진행하고 실제 공부·휴식 시간을 따로 기록합니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
          <span className="px-2.5 py-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-semibold">
            공부 누적 {formatKoreanDuration(studyTotalSeconds)}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-semibold text-[var(--text-secondary)]">
            휴식 누적 {formatKoreanDuration(breakTotalSeconds)}
          </span>
          {onOpenQuietFocus && (
            <button
              type="button"
              onClick={onOpenQuietFocus}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)] font-semibold text-[var(--accent-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
              <span>조용한 집중 모드</span>
            </button>
          )}
        </div>
      </div>

      {/* All Study Completed Banner */}
      {completionNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 shrink-0" />
            <span className="font-semibold">{completionNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setCompletionNotice(null)}
            className="text-[11px] underline shrink-0 cursor-pointer"
          >
            확인
          </button>
        </div>
      )}

      {/* Synchronized Main Timer Card */}
      <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isBreakPhase ? (
              <Coffee className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            ) : (
              <Clock className="w-4 h-4 text-[var(--accent-primary)]" />
            )}
            <span className="text-xs font-bold">
              {isBreakPhase
                ? '휴식 타이머 진행'
                : activeStudyEntry
                ? `현재 공부: ${activeStudyEntry.subject}`
                : '대기 중인 공부를 추가해 시작하세요'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setRuntime((prev) => ({
                  ...prev,
                  phase: 'study',
                  isRunning: false,
                  lastTickEpochMs: Date.now(),
                }))
              }
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                !isBreakPhase
                  ? 'bg-[var(--bg-surface)] border border-[var(--accent-primary)] text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              공부 모드
            </button>
            <button
              type="button"
              onClick={() =>
                setRuntime((prev) => ({
                  ...prev,
                  phase: 'break',
                  isRunning: false,
                  lastTickEpochMs: Date.now(),
                }))
              }
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                isBreakPhase
                  ? 'bg-[var(--bg-surface)] border border-[var(--accent-primary)] text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              휴식 모드
            </button>
          </div>
        </div>

        {/* Countdown + Actual vs Target Display */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-3xl font-bold tracking-tight tabular-nums">
              {formatHms(mainRemainingSec)}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
              {isBreakPhase ? '실제 휴식' : '실제 공부'} {formatHms(mainActualSec)} · 목표{' '}
              {formatHms(mainTargetSec)} ({mainProgressPct}%)
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!isBreakPhase && !activeStudyEntry}
              onClick={handleToggleMainTimer}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-40"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
              }}
            >
              {runtime.isRunning ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>일시정지</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>{isBreakPhase ? '휴식 시작' : '공부 시작'}</span>
                </>
              )}
            </button>

            {isBreakPhase ? (
              <button
                type="button"
                onClick={handleFinishBreakNow}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>휴식 종료</span>
              </button>
            ) : (
              activeStudyEntry && (
                <button
                  type="button"
                  onClick={() => handleFinishStudyEntry(activeStudyEntry)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>완료 처리</span>
                </button>
              )
            )}
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${mainProgressPct}%`,
              backgroundColor: 'var(--accent-primary)',
            }}
          />
        </div>

        {/* Custom Delta Time Adjust Controls (Applies to BOTH Study & Break Timers, no hardcoded +15m) */}
        <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[var(--text-secondary)]">
              시간 직접 조절:
            </span>
            <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
              <span>추가</span>
              <input
                type="number"
                min={1}
                value={runtime.addAdjustMinutes}
                onChange={(e) =>
                  setRuntime((prev) => ({
                    ...prev,
                    addAdjustMinutes: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                  }))
                }
                aria-label="추가할 시간(분)"
                className="w-14 px-2 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] tabular-nums"
              />
              <span>분</span>
            </label>
            <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
              <span>줄이기</span>
              <input
                type="number"
                min={1}
                value={runtime.subAdjustMinutes}
                onChange={(e) =>
                  setRuntime((prev) => ({
                    ...prev,
                    subAdjustMinutes: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                  }))
                }
                aria-label="줄일 시간(분)"
                className="w-14 px-2 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] tabular-nums"
              />
              <span>분</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {/* Study Target Adjust Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                공부 목표
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (activeStudyEntry) {
                      adjustStudyTargetMinutes(activeStudyEntry, safeAddDelta);
                    } else {
                      const nextTotal =
                        runtime.studyHoursInput * 60 +
                        runtime.studyMinutesInput +
                        safeAddDelta;
                      updateStudyInputs(Math.floor(nextTotal / 60), nextTotal % 60);
                    }
                  }}
                  className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  <Plus className="w-3 h-3" />
                  <span>{safeAddDelta}분</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (activeStudyEntry) {
                      adjustStudyTargetMinutes(activeStudyEntry, -safeSubDelta);
                    } else {
                      const nextTotal = Math.max(
                        1,
                        runtime.studyHoursInput * 60 +
                          runtime.studyMinutesInput -
                          safeSubDelta
                      );
                      updateStudyInputs(Math.floor(nextTotal / 60), nextTotal % 60);
                    }
                  }}
                  className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border border-[var(--border-hairline)] bg-[var(--bg-canvas)] cursor-pointer tabular-nums"
                >
                  <Minus className="w-3 h-3" />
                  <span>{safeSubDelta}분</span>
                </button>
              </div>
            </div>

            {/* Break Target Adjust Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                휴식 시간
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => adjustBreakTargetMinutes(safeAddDelta)}
                  className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  <Plus className="w-3 h-3" />
                  <span>{safeAddDelta}분</span>
                </button>
                <button
                  type="button"
                  onClick={() => adjustBreakTargetMinutes(-safeSubDelta)}
                  className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border border-[var(--border-hairline)] bg-[var(--bg-canvas)] cursor-pointer tabular-nums"
                >
                  <Minus className="w-3 h-3" />
                  <span>{safeSubDelta}분</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Break Duration Direct Input + Automation Toggles */}
        <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[var(--text-secondary)]">
              휴식 시간 설정:
            </span>
            <input
              type="number"
              min={0}
              value={runtime.breakHoursInput}
              onChange={(e) =>
                updateBreakInputs(Number(e.target.value), runtime.breakMinutesInput)
              }
              aria-label="휴식 시간(시)"
              className="w-12 px-1.5 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] tabular-nums"
            />
            <span className="text-[var(--text-muted)]">시간</span>
            <input
              type="number"
              min={0}
              value={runtime.breakMinutesInput}
              onChange={(e) =>
                updateBreakInputs(runtime.breakHoursInput, Number(e.target.value))
              }
              aria-label="휴식 시간(분)"
              className="w-14 px-1.5 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] tabular-nums"
            />
            <span className="text-[var(--text-muted)]">분</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={runtime.autoStartBreak}
                onChange={(e) =>
                  setRuntime((prev) => ({
                    ...prev,
                    autoStartBreak: e.target.checked,
                  }))
                }
                className="accent-[var(--accent-primary)]"
              />
              <span>공부 후 자동 휴식</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={runtime.autoStartNextStudy}
                onChange={(e) =>
                  setRuntime((prev) => ({
                    ...prev,
                    autoStartNextStudy: e.target.checked,
                  }))
                }
                className="accent-[var(--accent-primary)]"
              />
              <span>휴식 후 다음 공부 자동 시작</span>
            </label>
          </div>
        </div>
      </div>

      {/* Add Unlimited Study Subject (Hours + Minutes Direct Input) */}
      <form onSubmit={handleAddStudyEntry} className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="공부할 과목 또는 업무명"
            className="flex-1 min-w-[140px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
          />
          <div className="flex items-center gap-1 text-xs">
            <input
              type="number"
              min={0}
              value={runtime.studyHoursInput}
              onChange={(e) =>
                updateStudyInputs(Number(e.target.value), runtime.studyMinutesInput)
              }
              className="w-14 px-2 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm tabular-nums"
              aria-label="목표 시간(시)"
            />
            <span className="text-[var(--text-muted)]">시간</span>
            <input
              type="number"
              min={0}
              value={runtime.studyMinutesInput}
              onChange={(e) =>
                updateStudyInputs(runtime.studyHoursInput, Number(e.target.value))
              }
              className="w-16 px-2 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm tabular-nums"
              aria-label="목표 시간(분)"
            />
            <span className="text-[var(--text-muted)]">분</span>
          </div>
          <button
            type="submit"
            disabled={
              !subject.trim() ||
              runtime.studyHoursInput * 60 + runtime.studyMinutesInput < 1
            }
            className="px-3 py-2 rounded-xl text-xs font-semibold disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>목록 추가</span>
          </button>
        </div>
      </form>

      {/* Tabs: Active Study Queue / Completed Study Records / Break Records */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-subtle)] text-xs">
        <button
          type="button"
          onClick={() => setRecordsTab('queue')}
          className={`flex-1 py-1.5 px-2.5 rounded-lg cursor-pointer transition-colors tabular-nums ${
            recordsTab === 'queue'
              ? 'bg-[var(--bg-surface)] font-semibold shadow-xs'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          진행 중인 공부 ({pendingStudyQueue.length})
        </button>
        <button
          type="button"
          onClick={() => setRecordsTab('completed_study')}
          className={`flex-1 py-1.5 px-2.5 rounded-lg cursor-pointer transition-colors tabular-nums ${
            recordsTab === 'completed_study'
              ? 'bg-[var(--bg-surface)] font-semibold shadow-xs'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          완료된 공부 ({completedStudyRecords.length})
        </button>
        <button
          type="button"
          onClick={() => setRecordsTab('breaks')}
          className={`flex-1 py-1.5 px-2.5 rounded-lg cursor-pointer transition-colors tabular-nums ${
            recordsTab === 'breaks'
              ? 'bg-[var(--bg-surface)] font-semibold shadow-xs'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          휴식 기록 ({breakRecords.length})
        </button>
      </div>

      {/* Records List */}
      <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
        {recordsTab === 'queue' &&
          (pendingStudyQueue.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">
              진행 중인 공부 목록이 비어 있습니다. 위에서 과목과 목표 시간을 입력해 추가하세요.
            </p>
          ) : (
            pendingStudyQueue.map((entry, idx) => {
              const targetSec = getTargetSeconds(entry);
              const actualSec = getActualSeconds(entry);
              const pct = Math.min(100, Math.round((actualSec / Math.max(1, targetSec)) * 100));
              const isSelected = activeStudyEntry?.id === entry.id;
              const isThisRunning =
                !isBreakPhase && runtime.isRunning && activeStudyEntry?.id === entry.id;

              return (
                <div
                  key={entry.id}
                  className={`group p-3 rounded-xl bg-[var(--bg-canvas)] border space-y-2 ${
                    isSelected
                      ? 'border-[var(--accent-primary)]'
                      : 'border-[var(--border-hairline)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold text-[var(--accent-primary)] tabular-nums">
                          #{idx + 1}
                        </span>
                        <p className="text-sm font-semibold truncate">{entry.subject}</p>
                        {isSelected && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[10px] font-semibold text-[var(--accent-primary)]">
                            {isThisRunning ? '실행 중' : '선택됨'}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                        실제 공부 {formatHms(actualSec)} / 목표 {formatHms(targetSec)} ({pct}%)
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleQueueItem(entry)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] cursor-pointer tabular-nums"
                      >
                        {isThisRunning ? (
                          <>
                            <Pause className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                            <span>{formatHms(Math.max(0, targetSec - actualSec))}</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3 text-[var(--accent-primary)]" />
                            <span>시작</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => adjustStudyTargetMinutes(entry, safeAddDelta)}
                        className="px-2 py-1.5 rounded-lg text-[11px] bg-[var(--bg-subtle)] hover:opacity-80 cursor-pointer tabular-nums"
                      >
                        +{safeAddDelta}분
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustStudyTargetMinutes(entry, -safeSubDelta)}
                        className="px-2 py-1.5 rounded-lg text-[11px] bg-[var(--bg-subtle)] hover:opacity-80 cursor-pointer tabular-nums"
                      >
                        -{safeSubDelta}분
                      </button>

                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveQueueItem(idx, -1)}
                        aria-label="순서 위로"
                        className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === pendingStudyQueue.length - 1}
                        onClick={() => handleMoveQueueItem(idx, 1)}
                        aria-label="순서 아래로"
                        className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (runtime.activeEntryId === entry.id) {
                            setRuntime((prev) => ({
                              ...prev,
                              activeEntryId: null,
                              isRunning: false,
                            }));
                          }
                          onDeleteEntry(entry.id);
                        }}
                        aria-label="공부 항목 삭제"
                        className="p-1 text-[var(--text-muted)] hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: 'var(--accent-primary)',
                      }}
                    />
                  </div>
                </div>
              );
            })
          ))}

        {recordsTab === 'completed_study' &&
          (completedStudyRecords.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">
              아직 완료된 공부 기록이 없습니다. 목표 시간을 달성하면 자동으로 이곳에 보존됩니다.
            </p>
          ) : (
            completedStudyRecords.map((entry) => {
              const targetSec = getTargetSeconds(entry);
              const actualSec = getActualSeconds(entry);
              return (
                <div
                  key={entry.id}
                  className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <p className="text-sm font-semibold truncate">{entry.subject}</p>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                      실제 공부 {formatKoreanDuration(actualSec)} ({formatHms(actualSec)}) · 목표{' '}
                      {formatKoreanDuration(targetSec)} · {entry.date}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    aria-label="완료 기록 삭제"
                    className="p-1 text-[var(--text-muted)] hover:text-red-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          ))}

        {recordsTab === 'breaks' &&
          (breakRecords.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">
              기록된 휴식 시간이 없습니다.
            </p>
          ) : (
            breakRecords.map((entry) => {
              const actualSec = getActualSeconds(entry);
              return (
                <div
                  key={entry.id}
                  className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Coffee className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      <p className="text-sm font-semibold truncate">{entry.subject}</p>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                      실제 휴식 {formatKoreanDuration(actualSec)} ({formatHms(actualSec)}) ·{' '}
                      {entry.date}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    aria-label="휴식 기록 삭제"
                    className="p-1 text-[var(--text-muted)] hover:text-red-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          ))}
      </div>
    </div>
  );
};

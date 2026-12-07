import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CalendarRange,
  Check,
  Flag,
  FolderPlus,
  LayoutGrid,
  LogIn,
  LogOut,
  Maximize2,
  Menu,
  Pencil,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  AiPlanProposal,
  AppTab,
  BuiltinWidgetId,
  CalendarViewMode,
  CategoryColorMap,
  DailyCheckinItem,
  DesignSettings,
  ImportanceLevel,
  OneThingItem,
  PlannerState,
  PlannerWorkspace,
  ScheduleEvent,
  WidgetPlacement,
} from './types/planner';
import {
  addDaysYmd,
  detectScheduleConflicts,
  diffDaysYmd,
  formatDateRangeKorean,
  formatDDayBadge,
  formatKoreanFullDate,
  formatKoreanMonthDay,
  formatScheduleTimeRange,
  formatTimeDisplay,
  getDDaysForDate,
  getKstTodayString,
  getSchedulesForDate,
  isMultiDayDDay,
  isMultiDaySchedule,
  isValidYmd,
} from './utils/dateKst';
import { getWeekDates } from './utils/dateKst';
import { getKoreanHoliday } from './utils/koreanHolidays';
import {
  ACCENT_OPTIONS,
  THEME_OPTIONS,
  createInitialPlannerState,
} from './utils/sampleData';
import { executeVerifiedAiProposal } from './utils/aiPlannerExecutor';
import {
  areWorkspacesFunctionallyEqual,
  createBlankPlannerInWorkspace,
  deletePlannerInWorkspace,
  getActivePlannerRecord,
  hasMigratedGuestToUid,
  hasPlannerUserData,
  loadPendingSyncFlag,
  loadPendingSyncMeta,
  loadPlannerWorkspace,
  loadUserCachedWorkspace,
  markGuestMigratedToUid,
  mergeWorkspacesNonDestructive,
  renamePlannerInWorkspace,
  savePlannerWorkspace,
  saveUserCachedWorkspace,
  setPendingSyncFlag,
  switchActivePlannerInWorkspace,
  updateActivePlannerDataInWorkspace,
} from './utils/storage';
import {
  fetchUserCloudWorkspace,
  initializeUserCloudWorkspace,
  subscribeToUserCloudWorkspace,
  syncWorkspaceDiffToFirestore,
} from './utils/firestorePlannerSync';
import { useAuth } from './contexts/AuthContext';
import {
  getCloudSaveErrorFeedback,
  getFirestoreErrorCode,
  isNetworkOrOfflineError,
  isPermissionDeniedError,
} from './firebase';
import { AuthModal } from './components/AuthModal';
import { BrandLogo } from './components/BrandLogo';
import {
  CloudSaveStatus,
  SaveStatusIndicator,
  SidebarAccountCard,
} from './components/AccountControls';
import { WelcomeScreen } from './components/WelcomeScreen';
import { OnboardingFlow } from './components/OnboardingFlow';
import { AiPlannerBar } from './components/AiPlannerBar';
import { CalendarSection } from './components/CalendarSection';
import { ScheduleModal } from './components/ScheduleModal';
import { TodoWidget } from './components/widgets/TodoWidget';
import { HabitWidget, calcHabitWeeklyStats } from './components/widgets/HabitWidget';
import { DDayWidget } from './components/widgets/DDayWidget';
import { FocusWidget } from './components/widgets/FocusWidget';
import { ExpenseWidget } from './components/widgets/ExpenseWidget';
import { NoteWidget } from './components/widgets/NoteWidget';
import { WorkoutCoachWidget } from './components/widgets/WorkoutCoachWidget';
import { OneThingWidget } from './components/widgets/OneThingWidget';
import { DailyCheckinWidget } from './components/widgets/DailyCheckinWidget';
import { ActivitySummaryWidget } from './components/widgets/ActivitySummaryWidget';
import {
  AiRecommendWidget,
  ChecklistWidget,
  RoutineWidget,
} from './components/widgets/RoutineAndChecklistWidgets';
import {
  CustomWidgetCard,
  NewCustomWidgetModal,
} from './components/widgets/CustomWidgetCard';
import { QuietFocusOverlay } from './components/QuietFocusOverlay';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { SettingsView } from './components/SettingsView';
import { WidgetOrderManager } from './components/WidgetOrderManager';
import { SiteFooter } from './components/SiteFooter';

export default function App() {
  const {
    user,
    authReady,
    emailVerified,
    signOutUser,
    resendVerificationEmail,
    refreshVerificationStatus,
  } = useAuth();

  const [workspace, setWorkspace] = useState<PlannerWorkspace>(() => loadPlannerWorkspace());
  const activePlanner = useMemo(() => getActivePlannerRecord(workspace), [workspace]);
  const state = activePlanner.data;
  const setState = (
    updater: PlannerState | ((prev: PlannerState) => PlannerState)
  ) => {
    setWorkspace((prevWs) =>
      updateActivePlannerDataInWorkspace(prevWs, (prevData) =>
        typeof updater === 'function' ? updater(prevData) : updater
      )
    );
  };

  // Cloud auth / save / sync state
  const [saveStatus, setSaveStatus] = useState<CloudSaveStatus>('guest');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);
  const [cloudHydratedUid, setCloudHydratedUid] = useState<string | null>(null);
  const [guestDraftOfferAvailable, setGuestDraftOfferAvailable] = useState(false);
  const [recoverableDraft, setRecoverableDraft] = useState<{
    uid: string;
    cloudWorkspace: PlannerWorkspace | null;
    scheduleCount: number;
    updatedAtLabel: string;
  } | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('login');
  const [authModalReason, setAuthModalReason] = useState<string | undefined>(undefined);

  const workspaceRef = useRef<PlannerWorkspace>(workspace);
  workspaceRef.current = workspace;
  const activeAuthUidRef = useRef<string | null>(user?.uid ?? null);
  activeAuthUidRef.current = user?.uid ?? null;
  const recoverableDraftRef = useRef(recoverableDraft);
  recoverableDraftRef.current = recoverableDraft;
  const lastSyncedWorkspaceRef = useRef<PlannerWorkspace | null>(null);
  const hydratedSnapshotRef = useRef<PlannerWorkspace | null>(null);
  const lastProcessedWorkspaceRef = useRef<PlannerWorkspace>(workspace);
  const saveTimerRef = useRef<number | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const prevAuthUidRef = useRef<string | null>(null);
  const prevEmailVerifiedRef = useRef<boolean>(Boolean(emailVerified));
  const saveInProgressRef = useRef(false);
  const queuedFlushRef = useRef(false);
  const hasEditedSinceLoadRef = useRef(false);
  const localRevisionRef = useRef(0);
  const savedRevisionRef = useRef(0);
  const retryAttemptRef = useRef(0);
  const flushSaveRef = useRef<(targetWs?: PlannerWorkspace) => Promise<boolean>>(
    async () => false
  );

  const [undoSnapshot, setUndoSnapshot] = useState<PlannerState | null>(null);
  const [todayKst, setTodayKst] = useState<string>(() => getKstTodayString());
  const [selectedDate, setSelectedDate] = useState<string>(() => getKstTodayString());
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    if (typeof window === 'undefined') return 'dashboard';
    const saved = window.localStorage.getItem('myday_active_tab_v1');
    if (saved === 'dashboard' || saved === 'calendar' || saved === 'widgets' || saved === 'settings') {
      return saved;
    }
    return 'dashboard';
  });
  const [calendarView, setCalendarView] = useState<CalendarViewMode>(
    () => state.design.defaultView
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarConfirmDeleteId, setSidebarConfirmDeleteId] = useState<string | null>(null);
  const [sidebarRenamingId, setSidebarRenamingId] = useState<string | null>(null);
  const [sidebarRenameDraft, setSidebarRenameDraft] = useState('');
  const [plannerSwitchNotice, setPlannerSwitchNotice] = useState<string | null>(null);

  // Schedule Modal state
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleModalDate, setScheduleModalDate] = useState(todayKst);
  const [scheduleStartTime, setScheduleStartTime] = useState<string | undefined>(undefined);
  const [scheduleEndTime, setScheduleEndTime] = useState<string | undefined>(undefined);
  const [editingSchedule, setEditingSchedule] = useState<ScheduleEvent | null>(null);

  // Quick todo input & inline edit in Selected Date Detail Panel
  const [quickDateTodoTitle, setQuickDateTodoTitle] = useState('');
  const [editingDateTodoId, setEditingDateTodoId] = useState<string | null>(null);
  const [editDateTodoTitle, setEditDateTodoTitle] = useState('');
  const [editDateTodoDue, setEditDateTodoDue] = useState(selectedDate);
  const [editDateTodoImp, setEditDateTodoImp] = useState<ImportanceLevel>('medium');

  // New Custom Widget Modal
  const [customWidgetModalOpen, setCustomWidgetModalOpen] = useState(false);

  // Quiet Focus Mode & Command Palette Modals
  const [quietFocusOpen, setQuietFocusOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  // Storage warning if localStorage quota or serialization fails
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  // Live customization preview draft when editing in Settings
  const [customizationDraft, setCustomizationDraft] = useState<{
    design: DesignSettings;
    widgets: WidgetPlacement[];
    categoryColors: CategoryColorMap;
  } | null>(null);
  const [justSavedCustomizationNotice, setJustSavedCustomizationNotice] =
    useState<string | null>(null);

  // Weekly goal inline editing
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(state.profile.weeklyGoal);

  // Dashboard inline widget visibility/order editor
  const [dashboardWidgetEditorOpen, setDashboardWidgetEditorOpen] = useState(false);

  const persistLocalForCurrentSession = useCallback(
    (ws: PlannerWorkspace): boolean => {
      const ok = user?.uid
        ? saveUserCachedWorkspace(user.uid, ws)
        : savePlannerWorkspace(ws);
      setStorageWarning(
        ok
          ? null
          : '브라우저 저장 공간이 부족하여 일부 변경사항을 기기에 저장하지 못했습니다. JSON 백업을 내려받아 안전하게 보관해 주세요.'
      );
      return ok;
    },
    [user?.uid]
  );

  const openAuthModal = useCallback(
    (mode: 'login' | 'signup' = 'login', reason?: string) => {
      setAuthModalMode(mode);
      setAuthModalReason(reason);
      setAuthModalOpen(true);
    },
    []
  );

  const formatSavedClock = () => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  };

  const clearScheduledSaveTimers = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const flushSaveToCloud = useCallback(
    async (targetWs?: PlannerWorkspace): Promise<boolean> => {
      if (!user) return false;
      const snapshotUid = user.uid;

      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }

      const initialWs = targetWs ?? workspaceRef.current;
      saveUserCachedWorkspace(snapshotUid, initialWs);

      if (!user.emailVerified) {
        setPendingSyncFlag(snapshotUid, true, initialWs);
        setSaveStatus('unverified');
        setSaveErrorMsg(
          '이메일 인증을 완료해야 클라우드에 저장됩니다. 작성하신 내용은 이 기기에 임시 보관 중입니다.'
        );
        return false;
      }

      if (saveInProgressRef.current) {
        queuedFlushRef.current = true;
        return false;
      }

      saveInProgressRef.current = true;
      setSaveStatus('saving');
      setSaveErrorMsg(null);

      try {
        let useExplicitTarget = Boolean(targetWs);
        let refreshedTokenOnce = false;

        while (true) {
          queuedFlushRef.current = false;
          const targetRev = localRevisionRef.current;
          const rawCandidate =
            useExplicitTarget && targetWs ? targetWs : workspaceRef.current;
          useExplicitTarget = false;

          // If recoverable cloud snapshot exists and we are syncing forward, merge non-destructively so no schedules are lost
          const pendingCloudBase = recoverableDraftRef.current?.cloudWorkspace;
          const wsToSave =
            pendingCloudBase && !targetWs
              ? mergeWorkspacesNonDestructive(rawCandidate, pendingCloudBase)
              : rawCandidate;

          saveUserCachedWorkspace(snapshotUid, wsToSave);

          // Skip redundant Firestore write if workspace already functionally matches last synced snapshot
          if (
            lastSyncedWorkspaceRef.current &&
            areWorkspacesFunctionallyEqual(wsToSave, lastSyncedWorkspaceRef.current)
          ) {
            if (targetRev > savedRevisionRef.current) {
              savedRevisionRef.current = targetRev;
            }
            if (localRevisionRef.current === targetRev && !queuedFlushRef.current) {
              setPendingSyncFlag(snapshotUid, false);
              retryAttemptRef.current = 0;
              hasEditedSinceLoadRef.current = false;
              setRecoverableDraft(null);
              setSaveStatus('saved');
              setLastSavedAt(formatSavedClock());
              setSaveErrorMsg(null);
              break;
            }
            continue;
          }

          const userInfo = {
            uid: snapshotUid,
            email: user.email || '',
            displayName: user.displayName || '',
          };

          let synced: PlannerWorkspace;
          try {
            synced = lastSyncedWorkspaceRef.current
              ? await syncWorkspaceDiffToFirestore(
                  userInfo,
                  wsToSave,
                  lastSyncedWorkspaceRef.current
                )
              : await initializeUserCloudWorkspace(userInfo, wsToSave);
          } catch (innerErr) {
            // If JWT claim email_verified was stale right after verification, refresh token once
            if (
              !refreshedTokenOnce &&
              user.emailVerified &&
              isPermissionDeniedError(innerErr) &&
              typeof user.getIdToken === 'function'
            ) {
              refreshedTokenOnce = true;
              await user.getIdToken(true).catch(() => undefined);
              synced = lastSyncedWorkspaceRef.current
                ? await syncWorkspaceDiffToFirestore(
                    userInfo,
                    wsToSave,
                    lastSyncedWorkspaceRef.current
                  )
                : await initializeUserCloudWorkspace(userInfo, wsToSave);
            } else {
              throw innerErr;
            }
          }

          // Strict UID isolation: discard post-logout / account-switch completions
          if (activeAuthUidRef.current !== snapshotUid) {
            return false;
          }

          lastSyncedWorkspaceRef.current = synced;
          if (targetRev > savedRevisionRef.current) {
            savedRevisionRef.current = targetRev;
          }

          // Only mark synced if no newer local edits happened while in-flight
          if (localRevisionRef.current === targetRev && !queuedFlushRef.current) {
            setPendingSyncFlag(snapshotUid, false);
            retryAttemptRef.current = 0;
            hasEditedSinceLoadRef.current = false;
            setRecoverableDraft(null);
            setSaveStatus('saved');
            setLastSavedAt(formatSavedClock());
            setSaveErrorMsg(null);
            break;
          }
        }
        return true;
      } catch (err) {
        if (activeAuthUidRef.current !== snapshotUid) {
          return false;
        }
        // Protect unsynced local data: never clear local cache or pending flag on failure
        const latestWs = workspaceRef.current;
        saveUserCachedWorkspace(snapshotUid, latestWs);
        setPendingSyncFlag(snapshotUid, true, latestWs);

        const errCode = getFirestoreErrorCode(err);
        const feedback = getCloudSaveErrorFeedback(err, Boolean(user.emailVerified));
        const allowAutoRetry =
          feedback.retryable && errCode !== 'permission-denied';

        if (feedback.needsVerification) {
          setSaveStatus('unverified');
          setSaveErrorMsg(feedback.message);
        } else if (allowAutoRetry && retryAttemptRef.current < 3) {
          const nextAttempt = retryAttemptRef.current + 1;
          retryAttemptRef.current = nextAttempt;
          const delayMs = Math.min(16_000, 2000 * Math.pow(2, nextAttempt - 1));
          setSaveStatus('retrying');
          setSaveErrorMsg(
            `${feedback.message} (${nextAttempt}/3차 재시도 예정)`
          );
          retryTimerRef.current = window.setTimeout(() => {
            retryTimerRef.current = null;
            if (activeAuthUidRef.current === snapshotUid) {
              void flushSaveRef.current();
            }
          }, delayMs);
        } else {
          setSaveStatus('error');
          setSaveErrorMsg(feedback.message);
        }
        return false;
      } finally {
        saveInProgressRef.current = false;
      }
    },
    [user]
  );

  flushSaveRef.current = flushSaveToCloud;

  const handleRetrySaveClick = useCallback(async () => {
    if (!user) return;
    retryAttemptRef.current = 0;
    clearScheduledSaveTimers();
    await flushSaveToCloud();
  }, [user, clearScheduledSaveTimers, flushSaveToCloud]);

  const handleRecoverLocalDraft = useCallback(async () => {
    if (!user) return;
    retryAttemptRef.current = 0;
    clearScheduledSaveTimers();
    const cloudBase = recoverableDraft?.cloudWorkspace;
    if (cloudBase) {
      const merged = mergeWorkspacesNonDestructive(workspaceRef.current, cloudBase);
      hydratedSnapshotRef.current = merged;
      lastProcessedWorkspaceRef.current = merged;
      setWorkspace(merged);
      saveUserCachedWorkspace(user.uid, merged);
      await flushSaveToCloud(merged);
    } else {
      await flushSaveToCloud();
    }
  }, [user, recoverableDraft, clearScheduledSaveTimers, flushSaveToCloud]);

  const handleUseCloudVersion = useCallback(() => {
    if (!user || !recoverableDraft?.cloudWorkspace) return;
    const cloudWs = recoverableDraft.cloudWorkspace;
    clearScheduledSaveTimers();
    retryAttemptRef.current = 0;
    queuedFlushRef.current = false;
    hydratedSnapshotRef.current = cloudWs;
    setWorkspace(cloudWs);
    saveUserCachedWorkspace(user.uid, cloudWs);
    setPendingSyncFlag(user.uid, false);
    lastSyncedWorkspaceRef.current = cloudWs;
    localRevisionRef.current = 0;
    savedRevisionRef.current = 0;
    const activeRec = getActivePlannerRecord(cloudWs);
    setCalendarView(activeRec.data.design.defaultView);
    setGoalDraft(activeRec.data.profile.weeklyGoal);
    setRecoverableDraft(null);
    setSaveStatus('saved');
    setLastSavedAt(formatSavedClock());
    setSaveErrorMsg(null);
  }, [user, recoverableDraft, clearScheduledSaveTimers]);

  const handleLogout = useCallback(async () => {
    clearScheduledSaveTimers();
    retryAttemptRef.current = 0;
    queuedFlushRef.current = false;
    if (
      user?.uid &&
      user.emailVerified &&
      (loadPendingSyncFlag(user.uid) ||
        localRevisionRef.current > savedRevisionRef.current)
    ) {
      await flushSaveToCloud().catch(() => false);
    }
    await signOutUser();
    setCloudHydratedUid(null);
    lastSyncedWorkspaceRef.current = null;
    localRevisionRef.current = 0;
    savedRevisionRef.current = 0;
    setRecoverableDraft(null);
    setGuestDraftOfferAvailable(false);
    setSaveErrorMsg(null);
    setLastSavedAt(null);
    setSaveStatus('guest');
  }, [user, clearScheduledSaveTimers, flushSaveToCloud, signOutUser]);

  // Hydrate user workspace from Cloud Firestore on auth change (strict UID isolation)
  useEffect(() => {
    if (!authReady) return;

    const currentUid = user?.uid ?? null;
    const prevUid = prevAuthUidRef.current;

    if (!currentUid) {
      clearScheduledSaveTimers();
      retryAttemptRef.current = 0;
      queuedFlushRef.current = false;
      hasEditedSinceLoadRef.current = false;
      localRevisionRef.current = 0;
      savedRevisionRef.current = 0;
      prevAuthUidRef.current = null;
      setCloudHydratedUid(null);
      lastSyncedWorkspaceRef.current = null;
      setRecoverableDraft(null);
      setGuestDraftOfferAvailable(false);
      setSaveStatus('guest');
      setSaveErrorMsg(null);
      if (prevUid !== null) {
        const guestWs = loadPlannerWorkspace();
        hydratedSnapshotRef.current = guestWs;
        lastProcessedWorkspaceRef.current = guestWs;
        setWorkspace(guestWs);
        const activeRec = getActivePlannerRecord(guestWs);
        setCalendarView(activeRec.data.design.defaultView);
        setGoalDraft(activeRec.data.profile.weeklyGoal);
      }
      return;
    }

    if (prevUid === currentUid) {
      return;
    }

    let cancelled = false;
    clearScheduledSaveTimers();
    retryAttemptRef.current = 0;
    queuedFlushRef.current = false;
    hasEditedSinceLoadRef.current = false;
    localRevisionRef.current = 0;
    savedRevisionRef.current = 0;
    lastSyncedWorkspaceRef.current = null;
    setRecoverableDraft(null);
    prevAuthUidRef.current = currentUid;
    setCloudHydratedUid(null);
    setSaveStatus('loading');
    setSaveErrorMsg(null);

    const activeUser = user!;

    const hydrate = async () => {
      const cachedWs = loadUserCachedWorkspace(currentUid);
      const hasPending = loadPendingSyncFlag(currentUid);
      const pendingMeta = loadPendingSyncMeta(currentUid);
      if (hasPending && cachedWs) {
        hydratedSnapshotRef.current = cachedWs;
        lastProcessedWorkspaceRef.current = cachedWs;
        setWorkspace(cachedWs);
        const activeRec = getActivePlannerRecord(cachedWs);
        setCalendarView(activeRec.data.design.defaultView);
        setGoalDraft(activeRec.data.profile.weeklyGoal);
      }

      try {
        const cloudRes = await fetchUserCloudWorkspace(currentUid);
        if (cancelled) return;

        if (cloudRes.exists && cloudRes.workspace) {
          if (
            hasPending &&
            cachedWs &&
            !areWorkspacesFunctionallyEqual(cachedWs, cloudRes.workspace)
          ) {
            // Preserve latest local unsynced edits and surface recovery flow without auto-looping
            hydratedSnapshotRef.current = cachedWs;
            lastProcessedWorkspaceRef.current = cachedWs;
            setWorkspace(cachedWs);
            lastSyncedWorkspaceRef.current = cloudRes.workspace;
            localRevisionRef.current = 1;
            savedRevisionRef.current = 0;
            hasEditedSinceLoadRef.current = false;
            const activeRec = getActivePlannerRecord(cachedWs);
            setCalendarView(activeRec.data.design.defaultView);
            setGoalDraft(activeRec.data.profile.weeklyGoal);
            setCloudHydratedUid(currentUid);
            setRecoverableDraft({
              uid: currentUid,
              cloudWorkspace: cloudRes.workspace,
              scheduleCount: activeRec.data.schedules.length,
              updatedAtLabel: pendingMeta?.updatedAt || new Date().toISOString(),
            });
            setSaveStatus('recoverable');
            setSaveErrorMsg(
              '이 기기에 클라우드로 아직 반영되지 않은 변경사항이 남아 있습니다. 병합 후 복구 저장하거나 클라우드 버전으로 맞출 수 있습니다.'
            );
          } else {
            setPendingSyncFlag(currentUid, false);
            hydratedSnapshotRef.current = cloudRes.workspace;
            lastProcessedWorkspaceRef.current = cloudRes.workspace;
            setWorkspace(cloudRes.workspace);
            saveUserCachedWorkspace(currentUid, cloudRes.workspace);
            lastSyncedWorkspaceRef.current = cloudRes.workspace;
            const activeRec = getActivePlannerRecord(cloudRes.workspace);
            setCalendarView(activeRec.data.design.defaultView);
            setGoalDraft(activeRec.data.profile.weeklyGoal);
            setCloudHydratedUid(currentUid);
            setSaveStatus('saved');
            setLastSavedAt(formatSavedClock());

            // Check if unmigrated guest draft exists locally so we never silently discard it
            if (!hasMigratedGuestToUid(currentUid)) {
              const guestWs = loadPlannerWorkspace();
              if (guestWs.planners.some((p) => hasPlannerUserData(p.data))) {
                setGuestDraftOfferAvailable(true);
              }
            }
          }
        } else {
          // Brand new cloud account (or partial user doc with no planners): preserve local/guest data safely
          const guestWs = loadPlannerWorkspace();
          const guestHasData =
            Boolean(guestWs.hasOpenedApp) ||
            guestWs.planners.length > 1 ||
            guestWs.planners.some((p) => hasPlannerUserData(p.data));

          const initialWs =
            cachedWs &&
            (hasPending || cachedWs.planners.some((p) => hasPlannerUserData(p.data)))
              ? cachedWs
              : guestWs;

          const activeWs: PlannerWorkspace = {
            ...initialWs,
            stage:
              initialWs.stage === 'welcome' && (guestHasData || hasPending)
                ? 'app'
                : initialWs.stage,
          };

          hydratedSnapshotRef.current = activeWs;
          lastProcessedWorkspaceRef.current = activeWs;
          setWorkspace(activeWs);
          saveUserCachedWorkspace(currentUid, activeWs);
          const activeRec = getActivePlannerRecord(activeWs);
          setCalendarView(activeRec.data.design.defaultView);
          setGoalDraft(activeRec.data.profile.weeklyGoal);

          if (activeUser.emailVerified) {
            const synced = await initializeUserCloudWorkspace(
              {
                uid: currentUid,
                email: activeUser.email || '',
                displayName: activeUser.displayName || '',
              },
              activeWs
            );
            if (cancelled) return;
            lastSyncedWorkspaceRef.current = synced;
            setPendingSyncFlag(currentUid, false);
            markGuestMigratedToUid(currentUid);
            setCloudHydratedUid(currentUid);
            setSaveStatus('saved');
            setLastSavedAt(formatSavedClock());
          } else {
            lastSyncedWorkspaceRef.current = null;
            setPendingSyncFlag(currentUid, true, activeWs);
            setCloudHydratedUid(currentUid);
            setSaveStatus('unverified');
            setSaveErrorMsg(
              '이메일 인증을 완료하시면 현재 플래너가 계정에 자동 저장됩니다.'
            );
          }
        }
      } catch (err) {
        if (cancelled) return;
        if (cachedWs) {
          hydratedSnapshotRef.current = cachedWs;
          lastProcessedWorkspaceRef.current = cachedWs;
          setWorkspace(cachedWs);
          const activeRec = getActivePlannerRecord(cachedWs);
          setCalendarView(activeRec.data.design.defaultView);
          setGoalDraft(activeRec.data.profile.weeklyGoal);
          if (hasPending) {
            setPendingSyncFlag(currentUid, true, cachedWs);
            localRevisionRef.current = 1;
            hasEditedSinceLoadRef.current = false;
            setRecoverableDraft({
              uid: currentUid,
              cloudWorkspace: null,
              scheduleCount: activeRec.data.schedules.length,
              updatedAtLabel: pendingMeta?.updatedAt || new Date().toISOString(),
            });
          }
        }
        setCloudHydratedUid(currentUid);
        const errCode = getFirestoreErrorCode(err);
        const feedback = getCloudSaveErrorFeedback(err, Boolean(activeUser.emailVerified));
        if (hasPending && cachedWs) {
          setSaveStatus('recoverable');
          setSaveErrorMsg(
            '오프라인 상태이거나 연결이 불안정해 기기 임시 데이터로 복원했습니다. 연결 후 복구 저장을 눌러 주세요.'
          );
        } else if (feedback.needsVerification) {
          setSaveStatus('unverified');
          setSaveErrorMsg(feedback.message);
        } else {
          setSaveStatus('error');
          setSaveErrorMsg(feedback.message);
          if (
            feedback.retryable &&
            errCode !== 'permission-denied' &&
            activeUser.emailVerified
          ) {
            setPendingSyncFlag(currentUid, true, cachedWs ?? workspaceRef.current);
          }
        }
      }
    };

    void hydrate();

    return () => {
      cancelled = true;
    };
  }, [authReady, user?.uid, clearScheduledSaveTimers]);

  // If email verification flips to true after hydration, flush pending local workspace automatically
  useEffect(() => {
    const wasVerified = prevEmailVerifiedRef.current;
    prevEmailVerifiedRef.current = emailVerified;
    if (
      authReady &&
      user &&
      !wasVerified &&
      emailVerified &&
      cloudHydratedUid === user.uid &&
      (loadPendingSyncFlag(user.uid) ||
        localRevisionRef.current > savedRevisionRef.current)
    ) {
      retryAttemptRef.current = 0;
      void flushSaveRef.current();
    }
  }, [authReady, user, emailVerified, cloudHydratedUid]);

  // Clear scheduled timers on component unmount
  useEffect(() => {
    return () => {
      clearScheduledSaveTimers();
    };
  }, [clearScheduledSaveTimers]);

  // Real-time remote sync across devices when authenticated and no local pending writes
  useEffect(() => {
    if (!authReady || !user || cloudHydratedUid !== user.uid) return;
    const currentUid = user.uid;
    const unsubscribe = subscribeToUserCloudWorkspace(
      currentUid,
      (remoteWs) => {
        if (
          loadPendingSyncFlag(currentUid) ||
          saveInProgressRef.current ||
          localRevisionRef.current > savedRevisionRef.current ||
          Boolean(recoverableDraftRef.current)
        ) {
          return;
        }
        if (areWorkspacesFunctionallyEqual(remoteWs, workspaceRef.current)) {
          return;
        }
        hydratedSnapshotRef.current = remoteWs;
        lastProcessedWorkspaceRef.current = remoteWs;
        setWorkspace(remoteWs);
        saveUserCachedWorkspace(currentUid, remoteWs);
        lastSyncedWorkspaceRef.current = remoteWs;
        const activeRec = getActivePlannerRecord(remoteWs);
        setCalendarView(activeRec.data.design.defaultView);
        setGoalDraft(activeRec.data.profile.weeklyGoal);
        setSaveStatus('saved');
      },
      (err) => {
        if (!isNetworkOrOfflineError(err)) {
          console.error('[HARUON CloudSync] Subscription interrupted.');
        }
      }
    );
    return () => unsubscribe();
  }, [authReady, user, cloudHydratedUid]);

  // Auto-retry pending cloud save ONLY when browser transitions back online (and not awaiting manual conflict resolution)
  useEffect(() => {
    if (!user) return;
    const onOnline = () => {
      if (
        !recoverableDraftRef.current &&
        (loadPendingSyncFlag(user.uid) ||
          localRevisionRef.current > savedRevisionRef.current) &&
        user.emailVerified &&
        !saveInProgressRef.current
      ) {
        retryAttemptRef.current = 0;
        clearScheduledSaveTimers();
        void flushSaveRef.current();
      }
    };
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('online', onOnline);
    };
  }, [user, clearScheduledSaveTimers]);

  // Flush pending local & cloud saves on input blur, tab hide, or page unload
  useEffect(() => {
    const flushNowBestEffort = () => {
      const ws = workspaceRef.current;
      if (user?.uid) {
        saveUserCachedWorkspace(user.uid, ws);
        if (
          user.emailVerified &&
          cloudHydratedUid === user.uid &&
          !recoverableDraftRef.current &&
          (localRevisionRef.current > savedRevisionRef.current ||
            loadPendingSyncFlag(user.uid))
        ) {
          if (saveTimerRef.current !== null) {
            window.clearTimeout(saveTimerRef.current);
            saveTimerRef.current = null;
          }
          void flushSaveRef.current();
        }
      } else {
        savePlannerWorkspace(ws);
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushNowBestEffort();
      }
    };

    const onFocusOut = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') &&
        saveTimerRef.current !== null &&
        user?.uid &&
        user.emailVerified &&
        cloudHydratedUid === user.uid &&
        !recoverableDraftRef.current
      ) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = window.setTimeout(() => {
          saveTimerRef.current = null;
          void flushSaveRef.current();
        }, 250);
      }
    };

    window.addEventListener('pagehide', flushNowBestEffort);
    window.addEventListener('beforeunload', flushNowBestEffort);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      window.removeEventListener('pagehide', flushNowBestEffort);
      window.removeEventListener('beforeunload', flushNowBestEffort);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, [user?.uid, user?.emailVerified, cloudHydratedUid]);

  // Persist locally immediately & schedule debounced auto-save to Firestore (800ms) without stranding timers
  useEffect(() => {
    if (!user) {
      const ok = savePlannerWorkspace(workspace);
      setStorageWarning(
        ok
          ? null
          : '브라우저 저장 공간이 부족하여 기기에 저장하지 못했습니다. 설정에서 JSON 백업을 권장합니다.'
      );
      lastProcessedWorkspaceRef.current = workspace;
      setSaveStatus('guest');
      return;
    }

    const ok = saveUserCachedWorkspace(user.uid, workspace);
    if (!ok) {
      setStorageWarning(
        '브라우저 임시 캐시 저장에 실패했습니다. 네트워크 연결 시 클라우드 저장을 확인해 주세요.'
      );
    } else {
      setStorageWarning(null);
    }

    const workspaceChanged = workspace !== lastProcessedWorkspaceRef.current;
    if (workspaceChanged) {
      lastProcessedWorkspaceRef.current = workspace;

      // Ignore state updates originating from cloud hydration or local-cache restore
      if (hydratedSnapshotRef.current === workspace) {
        return;
      }

      hasEditedSinceLoadRef.current = true;
      localRevisionRef.current += 1;
      retryAttemptRef.current = 0;
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }

      setPendingSyncFlag(user.uid, true, workspace);
      setSaveStatus(emailVerified ? 'local_saved' : 'unverified');
    }

    // Wait for initial cloud hydration before scheduling automatic cloud writes
    if (cloudHydratedUid !== user.uid) {
      return;
    }

    if (!emailVerified) {
      if (localRevisionRef.current > savedRevisionRef.current || loadPendingSyncFlag(user.uid)) {
        setSaveStatus('unverified');
      }
      return;
    }

    // Do not auto-loop over an unresolved reload recovery conflict unless user makes a new edit
    if (recoverableDraftRef.current && !hasEditedSinceLoadRef.current) {
      return;
    }

    // Nothing unsaved to sync
    if (localRevisionRef.current <= savedRevisionRef.current) {
      return;
    }

    if (saveInProgressRef.current) {
      queuedFlushRef.current = true;
      return;
    }

    // Reschedule debounce on fresh data edit, or start if no timer is currently active
    if (workspaceChanged && saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    if (saveTimerRef.current === null) {
      setSaveStatus('pending');
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void flushSaveRef.current();
      }, 800);
    }
  }, [workspace, user, emailVerified, cloudHydratedUid]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('myday_active_tab_v1', activeTab);
    }
  }, [activeTab]);

  // Manage Settings live preview draft lifecycle without touching user records
  useEffect(() => {
    if (activeTab === 'settings') {
      setCustomizationDraft({
        design: state.design,
        widgets: state.widgets,
        categoryColors: state.categoryColors,
      });
    } else {
      setCustomizationDraft(null);
      setJustSavedCustomizationNotice(null);
    }
    // Intentionally sync draft on tab/planner change so edits in settings stay buffered until saved or canceled
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, activePlanner.plannerId]);

  // Global Cmd/Ctrl + K hotkey for Quick Search & Command Palette
  useEffect(() => {
    if (workspace.stage !== 'app') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [workspace.stage]);

  // Keep todayKst fresh across midnight KST or when returning to tab
  useEffect(() => {
    const syncToday = () => {
      const current = getKstTodayString();
      setTodayKst((prev) => (prev === current ? prev : current));
    };
    const interval = window.setInterval(syncToday, 60_000);
    const onVisChange = () => {
      if (document.visibilityState === 'visible') {
        syncToday();
      }
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, []);

  const handleChangeCalendarView = (mode: CalendarViewMode) => {
    setCalendarView(mode);
    setState((prev) => ({
      ...prev,
      design: { ...prev.design, defaultView: mode },
    }));
  };

  const effectiveDesign =
    activeTab === 'settings' && customizationDraft
      ? customizationDraft.design
      : state.design;
  const effectiveWidgets =
    activeTab === 'settings' && customizationDraft
      ? customizationDraft.widgets
      : state.widgets;
  const effectiveCategoryColors =
    activeTab === 'settings' && customizationDraft
      ? customizationDraft.categoryColors
      : state.categoryColors;

  const hasUnsavedCustomization = useMemo(() => {
    if (activeTab !== 'settings' || !customizationDraft) return false;
    return (
      JSON.stringify(customizationDraft.design) !== JSON.stringify(state.design) ||
      JSON.stringify(customizationDraft.widgets) !== JSON.stringify(state.widgets) ||
      JSON.stringify(customizationDraft.categoryColors) !==
        JSON.stringify(state.categoryColors)
    );
  }, [
    activeTab,
    customizationDraft,
    state.design,
    state.widgets,
    state.categoryColors,
  ]);

  // Apply active or live-preview theme, accent CSS variables (with dark-mode WCAG contrast), and font class
  useEffect(() => {
    const root = document.documentElement;
    const themeClasses = [
      'theme-cream',
      'theme-white',
      'theme-sage',
      'theme-lavender',
      'theme-pastel',
      'theme-monotone',
      'theme-dark',
    ];
    root.classList.remove(...themeClasses);
    root.classList.add(`theme-${effectiveDesign.theme}`);

    const isDarkTheme = effectiveDesign.theme === 'dark';
    if (isDarkTheme) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    const fontClasses = [
      'font-planner-sans',
      'font-planner-rounded',
      'font-planner-serif',
      'font-planner-mono',
      'font-planner-handwriting',
      'font-planner-essay',
      'font-planner-retro',
    ];
    root.classList.remove(...fontClasses);
    root.classList.add(`font-planner-${effectiveDesign.font}`);

    const accentObj =
      ACCENT_OPTIONS.find((a) => a.id === effectiveDesign.accent) ?? ACCENT_OPTIONS[0];
    root.style.setProperty(
      '--accent-primary',
      isDarkTheme ? accentObj.darkPrimary : accentObj.primary
    );
    root.style.setProperty(
      '--accent-soft',
      isDarkTheme ? accentObj.darkSoft : accentObj.soft
    );
    root.style.setProperty(
      '--accent-contrast',
      isDarkTheme ? accentObj.darkContrast : accentObj.contrast
    );
  }, [effectiveDesign.theme, effectiveDesign.accent, effectiveDesign.font]);

  // Derived today/selected stats
  const selectedDaySchedules = useMemo(
    () => getSchedulesForDate(state.schedules, selectedDate),
    [state.schedules, selectedDate]
  );
  const selectedDayTodos = useMemo(
    () => state.todos.filter((t) => t.dueDate === selectedDate),
    [state.todos, selectedDate]
  );
  const selectedDayDDays = useMemo(
    () => getDDaysForDate(state.ddays, selectedDate),
    [state.ddays, selectedDate]
  );
  const todaySchedules = useMemo(
    () => getSchedulesForDate(state.schedules, todayKst),
    [state.schedules, todayKst]
  );
  const todayDDays = useMemo(
    () => getDDaysForDate(state.ddays, todayKst),
    [state.ddays, todayKst]
  );
  const todayTodos = useMemo(
    () => state.todos.filter((t) => t.dueDate === todayKst),
    [state.todos, todayKst]
  );
  const selectedDayHoliday = useMemo(
    () => getKoreanHoliday(selectedDate),
    [selectedDate]
  );

  // Weekly goal achievement rate calculated accurately from todos + habits
  const weeklyCompletionRate = useMemo(() => {
    const totalTodos = state.todos.length;
    const completedTodos = state.todos.filter((t) => t.completed).length;

    const weekDates = getWeekDates(todayKst, state.design.weekStart);
    let habitEffectiveDone = 0;
    let habitTotalTarget = 0;
    for (const habit of state.habits) {
      const stats = calcHabitWeeklyStats(habit, weekDates);
      habitEffectiveDone += stats.effectiveDone;
      habitTotalTarget += stats.target;
    }

    const totalItems = totalTodos + habitTotalTarget;
    if (totalItems === 0) return null;
    return Math.min(
      100,
      Math.round(((completedTodos + habitEffectiveDone) / totalItems) * 100)
    );
  }, [state.todos, state.habits, todayKst, state.design.weekStart]);

  const upcomingDDays = useMemo(() => {
    return [...state.ddays]
      .filter((d) => diffDaysYmd(d.targetDate, todayKst) >= 0)
      .sort(
        (a, b) =>
          diffDaysYmd(a.targetDate, todayKst) - diffDaysYmd(b.targetDate, todayKst)
      )
      .slice(0, 3);
  }, [state.ddays, todayKst]);

  const upcomingSchedules = useMemo(() => {
    const list: Array<{ ymd: string; event: ScheduleEvent }> = [];
    for (let i = 0; i <= 5; i++) {
      const ymd = addDaysYmd(todayKst, i);
      const evs = getSchedulesForDate(state.schedules, ymd);
      for (const ev of evs) {
        list.push({ ymd, event: ev });
      }
    }
    return list.slice(0, 4);
  }, [state.schedules, todayKst]);

  const todayOneThingTitle = useMemo(
    () => (state.oneThings ?? []).find((o) => o.date === todayKst)?.title,
    [state.oneThings, todayKst]
  );

  const handleCreateBlankPlanner = (options?: {
    reuseUnusedInitial?: boolean;
    name?: string;
    patchData?: (fresh: PlannerState) => PlannerState;
  }) => {
    const { nextWorkspace, newPlanner } = createBlankPlannerInWorkspace(workspace, options);
    persistLocalForCurrentSession(nextWorkspace);
    setWorkspace(nextWorkspace);
    setSelectedDate(todayKst);
    setCalendarView(newPlanner.data.design.defaultView);
    setUndoSnapshot(null);
    setEditingGoal(false);
    setGoalDraft(newPlanner.data.profile.weeklyGoal);
    setScheduleModalOpen(false);
    setMobileMenuOpen(false);
    setQuickDateTodoTitle('');
    setSidebarConfirmDeleteId(null);
    setSidebarRenamingId(null);
    setPlannerSwitchNotice(null);
  };

  const handleSwitchPlanner = (plannerId: string) => {
    const target = workspace.planners.find((p) => p.plannerId === plannerId);
    if (!target) return;
    const nextWs = switchActivePlannerInWorkspace(workspace, plannerId);
    persistLocalForCurrentSession(nextWs);
    setWorkspace(nextWs);
    setSelectedDate(todayKst);
    setCalendarView(target.data.design.defaultView);
    setUndoSnapshot(null);
    setEditingGoal(false);
    setGoalDraft(target.data.profile.weeklyGoal);
    setScheduleModalOpen(false);
    setMobileMenuOpen(false);
    setQuickDateTodoTitle('');
    setSidebarConfirmDeleteId(null);
    setSidebarRenamingId(null);
    setPlannerSwitchNotice(null);
  };

  const handleRenamePlanner = (plannerId: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) {
      setPlannerSwitchNotice('플래너 이름을 한 글자 이상 입력해 주세요.');
      return;
    }
    const nextWs = renamePlannerInWorkspace(workspace, plannerId, trimmed);
    persistLocalForCurrentSession(nextWs);
    setWorkspace(nextWs);
    setSidebarRenamingId(null);
    setPlannerSwitchNotice(null);
  };

  const handleDeletePlanner = (
    plannerId: string
  ): { ok: boolean; error?: string } => {
    const res = deletePlannerInWorkspace(workspace, plannerId);
    if (!res.ok) {
      setPlannerSwitchNotice(res.error);
      return { ok: false, error: res.error };
    }
    const nextActive = getActivePlannerRecord(res.nextWorkspace);
    persistLocalForCurrentSession(res.nextWorkspace);
    setWorkspace(res.nextWorkspace);
    if (workspace.activePlannerId === plannerId) {
      setSelectedDate(todayKst);
      setCalendarView(nextActive.data.design.defaultView);
      setUndoSnapshot(null);
      setEditingGoal(false);
      setGoalDraft(nextActive.data.profile.weeklyGoal);
      setScheduleModalOpen(false);
      setQuickDateTodoTitle('');
    }
    setSidebarConfirmDeleteId(null);
    setPlannerSwitchNotice(null);
    return { ok: true };
  };

  const handleImportGuestDraft = () => {
    if (!user) return;
    const guestWs = loadPlannerWorkspace();
    const candidate =
      guestWs.planners.find((p) => hasPlannerUserData(p.data)) ??
      getActivePlannerRecord(guestWs);
    handleCreateBlankPlanner({
      name: candidate.name ? `${candidate.name} (기기에서 가져옴)`.slice(0, 40) : '가져온 기존 플래너',
      patchData: () => ({ ...candidate.data, stage: 'app' }),
    });
    markGuestMigratedToUid(user.uid);
    setGuestDraftOfferAvailable(false);
  };

  // Apply AI operations strictly through verified application executor and verify persistence
  const handleApplyAiProposal = (
    proposal: AiPlanProposal
  ): {
    appliedCount: number;
    savedOk: boolean;
    touchedDates: string[];
    appliedSummaries: string[];
    warnings: string[];
    errors: string[];
  } => {
    const result = executeVerifiedAiProposal(state, proposal, {
      todayKst,
      selectedDate,
    });
    if (result.appliedCount === 0) {
      return {
        appliedCount: 0,
        savedOk: false,
        touchedDates: [],
        appliedSummaries: [],
        warnings: result.warnings,
        errors: result.errors,
      };
    }

    const nextWs = updateActivePlannerDataInWorkspace(workspace, () => result.nextState);
    const savedOk = persistLocalForCurrentSession(nextWs);
    if (!savedOk) {
      return {
        appliedCount: result.appliedCount,
        savedOk: false,
        touchedDates: result.touchedDates,
        appliedSummaries: [],
        warnings: result.warnings,
        errors: [
          ...result.errors,
          '브라우저 저장소(localStorage)에 저장하지 못해 일정 등록을 완료할 수 없습니다.',
        ],
      };
    }

    setUndoSnapshot(state);
    setWorkspace(nextWs);
    if (result.syncedDefaultView) {
      setCalendarView(result.syncedDefaultView);
    }
    if (result.touchedDates.length > 0) {
      setSelectedDate(result.touchedDates[0]);
      if (activeTab === 'widgets') {
        setActiveTab('dashboard');
      }
    }

    return {
      appliedCount: result.appliedCount,
      savedOk: true,
      touchedDates: result.touchedDates,
      appliedSummaries: result.appliedSummaries,
      warnings: result.warnings,
      errors: result.errors,
    };
  };

  const hasExistingPlanner =
    Boolean(workspace.hasOpenedApp) ||
    workspace.planners.length > 1 ||
    workspace.planners.some((p) => hasPlannerUserData(p.data));

  const authModalElement = (
    <AuthModal
      isOpen={authModalOpen}
      initialMode={authModalMode}
      reasonMessage={authModalReason}
      onClose={() => {
        setAuthModalOpen(false);
        setAuthModalReason(undefined);
      }}
    />
  );

  // Welcome stage
  if (workspace.stage === 'welcome') {
    return (
      <>
        <WelcomeScreen
          hasExistingPlanner={hasExistingPlanner}
          activePlannerName={activePlanner.name}
          user={user}
          authReady={authReady}
          onContinueExisting={() =>
            setWorkspace((prev) => ({ ...prev, stage: 'app', hasOpenedApp: true }))
          }
          onStartOnboarding={() =>
            setWorkspace((prev) => ({ ...prev, stage: 'onboarding' }))
          }
          onCreateBlankPlanner={() => {
            handleCreateBlankPlanner({ reuseUnusedInitial: true });
            setActiveTab('dashboard');
          }}
          onOpenAuth={openAuthModal}
          onLogout={handleLogout}
        />
        {authModalElement}
      </>
    );
  }

  // Onboarding stage
  if (workspace.stage === 'onboarding') {
    const freshDefaults = createInitialPlannerState(todayKst);
    const initialEnabledBuiltins = freshDefaults.widgets
      .filter((w) => w.type === 'builtin' && w.visible)
      .map((w) => w.id as BuiltinWidgetId);

    return (
      <>
        <OnboardingFlow
          initialProfile={freshDefaults.profile}
          initialDesign={freshDefaults.design}
          initialSelectedWidgets={initialEnabledBuiltins}
          onSkip={() => {
            if (hasExistingPlanner) {
              setWorkspace((prev) => ({ ...prev, stage: 'app', hasOpenedApp: true }));
            } else {
              handleCreateBlankPlanner({ reuseUnusedInitial: true });
              setActiveTab('dashboard');
            }
          }}
          onComplete={(profile, design, selectedWidgets) => {
            handleCreateBlankPlanner({
              reuseUnusedInitial: true,
              name: hasExistingPlanner ? '맞춤 플래너' : undefined,
              patchData: (fresh) => {
                const allBuiltinKeys: BuiltinWidgetId[] = [
                  'one_thing',
                  'todos',
                  'daily_checkin',
                  'dday',
                  'habits',
                  'focus',
                  'expenses',
                  'notes',
                  'activity_summary',
                  'ai_workout',
                  'routines',
                  'checklists',
                  'ai_recommend',
                ];
                const updatedBuiltinPlacements = allBuiltinKeys.map((id) => ({
                  id,
                  type: 'builtin' as const,
                  visible: selectedWidgets.includes(id),
                  size: (
                    id === 'ai_recommend' ||
                    id === 'ai_workout' ||
                    id === 'activity_summary'
                      ? 'wide'
                      : 'compact'
                  ) as 'wide' | 'compact',
                }));
                return {
                  ...fresh,
                  stage: 'app',
                  profile,
                  design,
                  widgets: updatedBuiltinPlacements,
                };
              },
            });
            setActiveTab('dashboard');
          }}
        />
        {authModalElement}
      </>
    );
  }

  // Render individual widget by placement
  const renderWidgetById = (id: string, type: 'builtin' | 'custom') => {
    if (type === 'custom') {
      const custom = state.customWidgets.find((c) => c.id === id);
      if (!custom) return null;
      return (
        <CustomWidgetCard
          widget={custom}
          onUpdateWidget={(updated) =>
            setState((prev) => ({
              ...prev,
              customWidgets: prev.customWidgets.map((c) =>
                c.id === updated.id ? updated : c
              ),
            }))
          }
          onDeleteWidget={(delId) =>
            setState((prev) => ({
              ...prev,
              customWidgets: prev.customWidgets.filter((c) => c.id !== delId),
              widgets: prev.widgets.filter((w) => w.id !== delId),
            }))
          }
        />
      );
    }

    switch (id as BuiltinWidgetId) {
      case 'todos':
        return (
          <TodoWidget
            todayKst={todayKst}
            selectedDate={selectedDate}
            todos={state.todos}
            profile={state.profile}
            schedules={state.schedules}
            ddays={state.ddays}
            habits={state.habits}
            onAddTodo={(todo) =>
              setState((prev) => ({ ...prev, todos: [todo, ...prev.todos] }))
            }
            onUpdateTodo={(updated) =>
              setState((prev) => ({
                ...prev,
                todos: prev.todos.map((t) => (t.id === updated.id ? updated : t)),
              }))
            }
            onToggleTodo={(tid) =>
              setState((prev) => ({
                ...prev,
                todos: prev.todos.map((t) =>
                  t.id === tid ? { ...t, completed: !t.completed } : t
                ),
              }))
            }
            onDeleteTodo={(tid) =>
              setState((prev) => ({
                ...prev,
                todos: prev.todos.filter((t) => t.id !== tid),
              }))
            }
            onMoveUnfinishedToDate={(_from, targetDate) => {
              if (!isValidYmd(targetDate)) return;
              setState((prev) => ({
                ...prev,
                todos: prev.todos.map((t) =>
                  !t.completed ? { ...t, dueDate: targetDate } : t
                ),
              }));
            }}
          />
        );
      case 'habits':
        return (
          <HabitWidget
            todayKst={todayKst}
            weekStart={state.design.weekStart}
            habits={state.habits}
            onAddHabit={(habit) =>
              setState((prev) => ({ ...prev, habits: [...prev.habits, habit] }))
            }
            onUpdateHabit={(updated) =>
              setState((prev) => ({
                ...prev,
                habits: prev.habits.map((h) => (h.id === updated.id ? updated : h)),
              }))
            }
            onToggleHabitDate={(hid, dateYmd) =>
              setState((prev) => ({
                ...prev,
                habits: prev.habits.map((h) => {
                  if (h.id !== hid) return h;
                  const has = h.completedDates.includes(dateYmd);
                  return {
                    ...h,
                    completedDates: has
                      ? h.completedDates.filter((d) => d !== dateYmd)
                      : [...h.completedDates, dateYmd],
                  };
                }),
              }))
            }
            onDeleteHabit={(hid) =>
              setState((prev) => ({
                ...prev,
                habits: prev.habits.filter((h) => h.id !== hid),
              }))
            }
          />
        );
      case 'dday':
        return (
          <DDayWidget
            todayKst={todayKst}
            ddays={state.ddays}
            onAddDDay={(item) =>
              setState((prev) => ({ ...prev, ddays: [...prev.ddays, item] }))
            }
            onUpdateDDay={(updated) =>
              setState((prev) => ({
                ...prev,
                ddays: prev.ddays.map((d) => (d.id === updated.id ? updated : d)),
              }))
            }
            onDeleteDDay={(did) =>
              setState((prev) => ({
                ...prev,
                ddays: prev.ddays.filter((d) => d.id !== did),
              }))
            }
            onSelectDate={(ymd) => setSelectedDate(ymd)}
          />
        );
      case 'one_thing':
        return (
          <OneThingWidget
            todayKst={todayKst}
            selectedDate={selectedDate}
            oneThings={state.oneThings ?? []}
            onUpsertOneThing={(item: OneThingItem) =>
              setState((prev) => {
                const list = prev.oneThings ?? [];
                const exists = list.some((o) => o.id === item.id || o.date === item.date);
                return {
                  ...prev,
                  oneThings: exists
                    ? list.map((o) =>
                        o.id === item.id || o.date === item.date ? item : o
                      )
                    : [item, ...list],
                };
              })
            }
            onDeleteOneThing={(oid) =>
              setState((prev) => ({
                ...prev,
                oneThings: (prev.oneThings ?? []).filter((o) => o.id !== oid),
              }))
            }
            onSelectDate={(ymd) => setSelectedDate(ymd)}
          />
        );
      case 'daily_checkin':
        return (
          <DailyCheckinWidget
            todayKst={todayKst}
            selectedDate={selectedDate}
            checkins={state.dailyCheckins ?? []}
            onUpsertCheckin={(item: DailyCheckinItem) =>
              setState((prev) => {
                const list = prev.dailyCheckins ?? [];
                const exists = list.some((c) => c.date === item.date);
                return {
                  ...prev,
                  dailyCheckins: exists
                    ? list.map((c) => (c.date === item.date ? item : c))
                    : [item, ...list],
                };
              })
            }
            onDeleteCheckin={(dateYmd) =>
              setState((prev) => ({
                ...prev,
                dailyCheckins: (prev.dailyCheckins ?? []).filter(
                  (c) => c.date !== dateYmd
                ),
              }))
            }
            onSelectDate={(ymd) => setSelectedDate(ymd)}
          />
        );
      case 'activity_summary':
        return (
          <ActivitySummaryWidget
            todayKst={todayKst}
            weekStart={effectiveDesign.weekStart}
            todos={state.todos}
            habits={state.habits}
            oneThings={state.oneThings ?? []}
            routines={state.routines}
            focusEntries={state.focusEntries}
            dailyCheckins={state.dailyCheckins ?? []}
          />
        );
      case 'focus':
        return (
          <FocusWidget
            plannerId={activePlanner.plannerId}
            todayKst={todayKst}
            entries={state.focusEntries}
            onOpenQuietFocus={() => setQuietFocusOpen(true)}
            onAddEntry={(entry) =>
              setState((prev) => ({
                ...prev,
                focusEntries: [...prev.focusEntries, entry],
              }))
            }
            onUpdateEntry={(updated) =>
              setState((prev) => ({
                ...prev,
                focusEntries: prev.focusEntries.map((f) =>
                  f.id === updated.id ? updated : f
                ),
              }))
            }
            onAddMinutes={(fid, minutes) =>
              setState((prev) => ({
                ...prev,
                focusEntries: prev.focusEntries.map((f) =>
                  f.id === fid
                    ? { ...f, actualMinutes: f.actualMinutes + minutes }
                    : f
                ),
              }))
            }
            onReorderStudyEntries={(orderedStudyIds) =>
              setState((prev) => {
                const pendingStudyById = new Map(
                  prev.focusEntries
                    .filter((f) => f.entryType !== 'break' && f.status !== 'completed')
                    .map((f) => [f.id, f])
                );
                const reorderedPending = orderedStudyIds
                  .map((id) => pendingStudyById.get(id))
                  .filter((item): item is NonNullable<typeof item> => Boolean(item));
                const others = prev.focusEntries.filter(
                  (f) => f.entryType === 'break' || f.status === 'completed'
                );
                return {
                  ...prev,
                  focusEntries: [...reorderedPending, ...others],
                };
              })
            }
            onDeleteEntry={(fid) =>
              setState((prev) => ({
                ...prev,
                focusEntries: prev.focusEntries.filter((f) => f.id !== fid),
              }))
            }
          />
        );
      case 'expenses':
        return (
          <ExpenseWidget
            todayKst={todayKst}
            selectedDate={selectedDate}
            expenses={state.expenses}
            monthlyBudget={state.monthlyBudget}
            onUpdateMonthlyBudget={(budget) =>
              setState((prev) => ({ ...prev, monthlyBudget: budget }))
            }
            onAddExpense={(item) =>
              setState((prev) => ({
                ...prev,
                expenses: [item, ...prev.expenses],
              }))
            }
            onUpdateExpense={(updated) =>
              setState((prev) => ({
                ...prev,
                expenses: prev.expenses.map((e) =>
                  e.id === updated.id ? updated : e
                ),
              }))
            }
            onDeleteExpense={(eid) =>
              setState((prev) => ({
                ...prev,
                expenses: prev.expenses.filter((e) => e.id !== eid),
              }))
            }
          />
        );
      case 'notes':
        return (
          <NoteWidget
            selectedDate={selectedDate}
            notes={state.notes}
            onSaveNote={(note) =>
              setState((prev) => {
                const exists = prev.notes.some((n) => n.id === note.id);
                return {
                  ...prev,
                  notes: exists
                    ? prev.notes.map((n) => (n.id === note.id ? note : n))
                    : [note, ...prev.notes],
                };
              })
            }
            onDeleteNote={(nid) =>
              setState((prev) => ({
                ...prev,
                notes: prev.notes.filter((n) => n.id !== nid),
              }))
            }
          />
        );
      case 'routines':
        return (
          <RoutineWidget
            todayKst={todayKst}
            routines={state.routines}
            onAddRoutine={(item) =>
              setState((prev) => ({ ...prev, routines: [...prev.routines, item] }))
            }
            onToggleRoutineToday={(rid, dateYmd) =>
              setState((prev) => ({
                ...prev,
                routines: prev.routines.map((r) => {
                  if (r.id !== rid) return r;
                  const has = r.completedDates.includes(dateYmd);
                  return {
                    ...r,
                    completedDates: has
                      ? r.completedDates.filter((d) => d !== dateYmd)
                      : [...r.completedDates, dateYmd],
                  };
                }),
              }))
            }
            onDeleteRoutine={(rid) =>
              setState((prev) => ({
                ...prev,
                routines: prev.routines.filter((r) => r.id !== rid),
              }))
            }
          />
        );
      case 'checklists':
        return (
          <ChecklistWidget
            checklists={state.checklists}
            onAddChecklist={(item) =>
              setState((prev) => ({
                ...prev,
                checklists: [...prev.checklists, item],
              }))
            }
            onToggleChecklist={(cid) =>
              setState((prev) => ({
                ...prev,
                checklists: prev.checklists.map((c) =>
                  c.id === cid ? { ...c, checked: !c.checked } : c
                ),
              }))
            }
            onDeleteChecklist={(cid) =>
              setState((prev) => ({
                ...prev,
                checklists: prev.checklists.filter((c) => c.id !== cid),
              }))
            }
          />
        );
      case 'ai_recommend':
        return (
          <AiRecommendWidget
            todayKst={todayKst}
            selectedDate={selectedDate}
            profile={state.profile}
            schedules={state.schedules}
            todos={state.todos}
            ddays={state.ddays}
            onScheduleSuggestedFocus={(event) =>
              setState((prev) => ({
                ...prev,
                schedules: [...prev.schedules, event],
              }))
            }
          />
        );
      case 'ai_workout':
        return (
          <WorkoutCoachWidget
            todayKst={todayKst}
            weekStart={state.design.weekStart}
            profile={state.profile}
            routines={state.routines}
            onUpdateWorkoutCoach={(workoutCoach) =>
              setState((prev) => ({
                ...prev,
                profile: { ...prev.profile, workoutCoach },
              }))
            }
            onAddRoutine={(item) =>
              setState((prev) => ({
                ...prev,
                routines: [...prev.routines, item],
              }))
            }
            onUpdateRoutine={(updated) =>
              setState((prev) => ({
                ...prev,
                routines: prev.routines.map((r) =>
                  r.id === updated.id ? updated : r
                ),
              }))
            }
            onToggleRoutineToday={(rid, dateYmd) =>
              setState((prev) => ({
                ...prev,
                routines: prev.routines.map((r) => {
                  if (r.id !== rid) return r;
                  const has = r.completedDates.includes(dateYmd);
                  return {
                    ...r,
                    completedDates: has
                      ? r.completedDates.filter((d) => d !== dateYmd)
                      : [...r.completedDates, dateYmd],
                  };
                }),
              }))
            }
            onDeleteRoutine={(rid) =>
              setState((prev) => ({
                ...prev,
                routines: prev.routines.filter((r) => r.id !== rid),
              }))
            }
          />
        );
      default:
        return null;
    }
  };

  const visibleWidgets = state.widgets.filter((w) => w.visible);

  const navItems: Array<{ id: AppTab; label: string; icon: React.ReactNode }> = [
    {
      id: 'dashboard',
      label: '대시보드',
      icon: <LayoutGrid className="w-4 h-4" />,
    },
    {
      id: 'calendar',
      label: '달력',
      icon: <CalendarDays className="w-4 h-4" />,
    },
    {
      id: 'widgets',
      label: '생활 위젯',
      icon: <SlidersHorizontal className="w-4 h-4" />,
    },
    {
      id: 'settings',
      label: '커스터마이징',
      icon: <Settings className="w-4 h-4" />,
    },
  ];

  const openNewScheduleFor = (date: string, startTime?: string, endTime?: string) => {
    setEditingSchedule(null);
    setScheduleModalDate(date);
    setScheduleStartTime(startTime);
    setScheduleEndTime(endTime);
    setScheduleModalOpen(true);
  };

  const openEditSchedule = (event: ScheduleEvent) => {
    setEditingSchedule(event);
    setScheduleModalDate(event.date);
    setScheduleStartTime(undefined);
    setScheduleEndTime(undefined);
    setScheduleModalOpen(true);
  };

  const handleToggleWidgetVisible = (wid: string) =>
    setState((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) =>
        w.id === wid ? { ...w, visible: !w.visible } : w
      ),
    }));

  const handleMoveWidgetOrder = (index: number, direction: -1 | 1) =>
    setState((prev) => {
      const arr = [...prev.widgets];
      const targetIdx = index + direction;
      if (targetIdx < 0 || targetIdx >= arr.length) return prev;
      const [moved] = arr.splice(index, 1);
      arr.splice(targetIdx, 0, moved);
      return { ...prev, widgets: arr };
    });

  const handleToggleWidgetSize = (wid: string) =>
    setState((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) =>
        w.id === wid
          ? { ...w, size: w.size === 'wide' ? 'compact' : 'wide' }
          : w
      ),
    }));

  const handleDeleteCustomWidget = (wid: string) => {
    setState((prev) => ({
      ...prev,
      customWidgets: prev.customWidgets.filter((c) => c.id !== wid),
      widgets: prev.widgets.filter((w) => w.id !== wid),
    }));
    setCustomizationDraft((prev) =>
      prev ? { ...prev, widgets: prev.widgets.filter((w) => w.id !== wid) } : null
    );
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[260px] lg:shrink-0 lg:flex-col lg:justify-between border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sticky top-0 h-screen overflow-y-auto">
        <div className="space-y-7">
          <div>
            <BrandLogo size="md" showKorean />
            <p className="text-xs text-[var(--text-muted)] mt-1.5">
              당신의 하루를 더 가치 있게.
            </p>
          </div>

          <nav className="space-y-1.5" aria-label="주 메뉴">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'font-semibold bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span style={active ? { color: 'var(--accent-primary)' } : undefined}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => openNewScheduleFor(selectedDate)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
              }}
            >
              <Plus className="w-4 h-4" />
              <span>새 일정 추가</span>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] cursor-pointer whitespace-nowrap"
                title="빠른 검색"
              >
                <Search className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>검색</span>
              </button>
              <button
                type="button"
                onClick={() => setQuietFocusOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] cursor-pointer whitespace-nowrap"
                title="조용한 집중 모드"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>집중 모드</span>
              </button>
            </div>
          </div>

          {/* Planner Switcher & Blank Planner Creation */}
          <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                내 플래너 ({workspace.planners.length})
              </p>
              <button
                type="button"
                onClick={() => handleCreateBlankPlanner()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer whitespace-nowrap"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>빈 플래너 만들기</span>
              </button>
            </div>

            <div className="space-y-1 max-h-48 overflow-y-auto pr-0.5">
              {workspace.planners.map((p) => {
                const isActive = p.plannerId === workspace.activePlannerId;
                const confirming = sidebarConfirmDeleteId === p.plannerId;
                const renaming = sidebarRenamingId === p.plannerId;
                return (
                  <div key={p.plannerId} className="space-y-1">
                    {renaming ? (
                      <div className="flex items-center gap-1 px-1.5 py-1 rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-canvas)]">
                        <input
                          type="text"
                          value={sidebarRenameDraft}
                          onChange={(e) => setSidebarRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleRenamePlanner(p.plannerId, sidebarRenameDraft);
                            } else if (e.key === 'Escape') {
                              setSidebarRenamingId(null);
                              setPlannerSwitchNotice(null);
                            }
                          }}
                          aria-label={`${p.name} 새 이름`}
                          maxLength={40}
                          autoFocus
                          className="flex-1 min-w-0 px-1.5 py-0.5 text-xs bg-transparent focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenamePlanner(p.plannerId, sidebarRenameDraft)}
                          className="px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer shrink-0"
                          style={{
                            backgroundColor: 'var(--accent-primary)',
                            color: 'var(--accent-contrast)',
                          }}
                        >
                          저장
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSidebarRenamingId(null);
                            setPlannerSwitchNotice(null);
                          }}
                          aria-label="이름 변경 취소"
                          className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div
                        className={`flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg text-xs border transition-colors ${
                          isActive
                            ? 'bg-[var(--bg-canvas)] border-[var(--accent-primary)] font-semibold'
                            : 'border-transparent hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSwitchPlanner(p.plannerId)}
                          className="flex-1 min-w-0 flex items-center gap-1.5 text-left cursor-pointer"
                        >
                          {isActive && (
                            <Check className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />
                          )}
                          <span className="truncate">{p.name}</span>
                          <span className="text-[10px] text-[var(--text-muted)] tabular-nums shrink-0">
                            {p.data.schedules.length}
                          </span>
                        </button>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setPlannerSwitchNotice(null);
                              setSidebarConfirmDeleteId(null);
                              setSidebarRenamingId(p.plannerId);
                              setSidebarRenameDraft(p.name);
                            }}
                            aria-label={`${p.name} 이름 변경`}
                            title="이름 변경"
                            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>

                          {workspace.planners.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setPlannerSwitchNotice(null);
                                setSidebarRenamingId(null);
                                setSidebarConfirmDeleteId(confirming ? null : p.plannerId);
                              }}
                              aria-label={`${p.name} 삭제`}
                              title="플래너 삭제"
                              className="p-1 rounded text-[var(--text-muted)] hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {confirming && (
                      <div className="px-2.5 py-2 rounded-lg bg-red-500/10 border border-red-500/30 space-y-1.5">
                        <p className="text-[11px] text-red-700 dark:text-red-300 leading-snug">
                          ‘{p.name}’만 삭제할까요? 다른 플래너는 유지됩니다.
                        </p>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeletePlanner(p.plannerId)}
                            className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-semibold cursor-pointer"
                          >
                            삭제
                          </button>
                          <button
                            type="button"
                            onClick={() => setSidebarConfirmDeleteId(null)}
                            className="px-2 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[10px] cursor-pointer"
                          >
                            취소
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {plannerSwitchNotice && (
              <p className="text-[11px] text-red-600 dark:text-red-400">{plannerSwitchNotice}</p>
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3 text-xs text-[var(--text-secondary)]">
          <SidebarAccountCard
            user={user}
            authReady={authReady}
            emailVerified={emailVerified}
            saveStatus={saveStatus}
            lastSavedAt={lastSavedAt}
            saveErrorMsg={saveErrorMsg}
            onOpenAuth={openAuthModal}
            onRetrySave={() => void handleRetrySaveClick()}
            onLogout={() => void handleLogout()}
            onResendVerification={resendVerificationEmail}
            onRefreshVerification={refreshVerificationStatus}
          />

          <div>
            <p className="text-[11px] text-[var(--text-muted)] mb-1.5">빠른 테마 전환</p>
            <div className="flex items-center gap-1.5">
              {THEME_OPTIONS.filter((t) =>
                ['cream', 'white', 'sage', 'lavender', 'dark'].includes(t.id)
              ).map((t) => {
                const active = effectiveDesign.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    title={`${t.label} 테마`}
                    aria-label={`${t.label} 테마로 변경`}
                    aria-pressed={active}
                    onClick={() => {
                      if (activeTab === 'settings' && customizationDraft) {
                        setCustomizationDraft((prev) =>
                          prev ? { ...prev, design: { ...prev.design, theme: t.id } } : prev
                        );
                      } else {
                        setState((prev) => ({
                          ...prev,
                          design: { ...prev.design, theme: t.id },
                        }));
                      }
                    }}
                    className={`w-6 h-6 rounded-lg border cursor-pointer transition-transform ${
                      active
                        ? 'ring-2 ring-[var(--accent-primary)] scale-105 border-transparent'
                        : 'border-[var(--border-hairline)] hover:scale-105'
                    }`}
                    style={{ backgroundColor: t.swatchBg }}
                  />
                );
              })}
            </div>
          </div>

          <div>
            <p className="font-semibold text-[var(--text-primary)] truncate">
              {activePlanner.name}
            </p>
            <p className="truncate text-[var(--text-muted)]">
              {state.profile.lifestyle} · {state.profile.purposes.join(', ') || '자유 기록'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setWorkspace((prev) => ({ ...prev, stage: 'welcome' }))}
            className="text-xs text-[var(--accent-primary)] hover:underline cursor-pointer"
          >
            첫 화면으로 돌아가기
          </button>
        </div>
      </aside>

      {/* Mobile Top Header + Collapsible Drawer */}
      <header className="lg:hidden sticky top-0 z-30 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] px-4 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((o) => !o)}
            aria-label={mobileMenuOpen ? '메뉴 닫기' : '메뉴 열기'}
            aria-expanded={mobileMenuOpen}
            className="p-2 rounded-lg border border-[var(--border-hairline)] cursor-pointer shrink-0"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <BrandLogo size="sm" />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="빠른 검색 열기"
            className="p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          </button>
          <button
            type="button"
            onClick={() => setQuietFocusOpen(true)}
            aria-label="조용한 집중 모드 열기"
            className="p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          </button>
          {authReady && !user && (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-canvas)] cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>로그인</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openNewScheduleFor(selectedDate)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>일정 추가</span>
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="lg:hidden bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] px-4 py-3 space-y-2.5">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm cursor-pointer ${
                activeTab === item.id
                  ? 'bg-[var(--bg-subtle)] font-semibold'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}

          {/* Mobile Planner Switcher + Blank Planner Creation */}
          <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5 px-1">
            <div className="flex items-center justify-between px-2">
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                내 플래너 ({workspace.planners.length})
              </span>
              <button
                type="button"
                onClick={() => handleCreateBlankPlanner()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>빈 플래너 만들기</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 px-2">
              {workspace.planners.map((p) => {
                const isActive = p.plannerId === workspace.activePlannerId;
                return (
                  <div
                    key={p.plannerId}
                    className={`inline-flex items-center rounded-lg text-xs border ${
                      isActive
                        ? 'border-[var(--accent-primary)] bg-[var(--bg-canvas)] font-semibold'
                        : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSwitchPlanner(p.plannerId)}
                      className="px-2.5 py-1 cursor-pointer"
                    >
                      {p.name} ({p.data.schedules.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPlannerSwitchNotice(null);
                        setSidebarRenamingId(p.plannerId);
                        setSidebarRenameDraft(p.name);
                      }}
                      aria-label={`${p.name} 이름 변경`}
                      className="pr-2 py-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
            {sidebarRenamingId && (
              <div className="flex items-center gap-1.5 px-2 pt-1">
                <input
                  type="text"
                  value={sidebarRenameDraft}
                  onChange={(e) => setSidebarRenameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleRenamePlanner(sidebarRenamingId, sidebarRenameDraft);
                    } else if (e.key === 'Escape') {
                      setSidebarRenamingId(null);
                    }
                  }}
                  aria-label="플래너 새 이름"
                  maxLength={40}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-canvas)] text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleRenamePlanner(sidebarRenamingId, sidebarRenameDraft)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  저장
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarRenamingId(null)}
                  className="px-2 py-1.5 rounded-lg text-xs border border-[var(--border-hairline)] bg-[var(--bg-surface)] cursor-pointer shrink-0"
                >
                  취소
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setCustomWidgetModalOpen(true);
              setMobileMenuOpen(false);
            }}
            className="w-full text-left px-3 py-2 text-xs text-[var(--accent-primary)] font-semibold cursor-pointer"
          >
            + 새 사용자 정의 위젯 추가
          </button>
          <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between px-3">
            <span className="text-xs text-[var(--text-muted)]">빠른 테마</span>
            <div className="flex items-center gap-1.5">
              {THEME_OPTIONS.filter((t) =>
                ['cream', 'white', 'sage', 'lavender', 'dark'].includes(t.id)
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-label={`${t.label} 테마`}
                  aria-pressed={effectiveDesign.theme === t.id}
                  onClick={() => {
                    if (activeTab === 'settings' && customizationDraft) {
                      setCustomizationDraft((prev) =>
                        prev ? { ...prev, design: { ...prev.design, theme: t.id } } : prev
                      );
                    } else {
                      setState((prev) => ({
                        ...prev,
                        design: { ...prev.design, theme: t.id },
                      }));
                    }
                  }}
                  className={`w-6 h-6 rounded-lg border cursor-pointer ${
                    effectiveDesign.theme === t.id
                      ? 'ring-2 ring-[var(--accent-primary)] border-transparent'
                      : 'border-[var(--border-hairline)]'
                  }`}
                  style={{ backgroundColor: t.swatchBg }}
                />
              ))}
            </div>
          </div>
          <div className="pt-2 border-t border-[var(--border-hairline)] px-1">
            <SidebarAccountCard
              user={user}
              authReady={authReady}
              emailVerified={emailVerified}
              saveStatus={saveStatus}
              lastSavedAt={lastSavedAt}
              saveErrorMsg={saveErrorMsg}
              onOpenAuth={(m, r) => {
                setMobileMenuOpen(false);
                openAuthModal(m, r);
              }}
              onRetrySave={() => void handleRetrySaveClick()}
              onLogout={() => {
                setMobileMenuOpen(false);
                void handleLogout();
              }}
              onResendVerification={resendVerificationEmail}
              onRefreshVerification={refreshVerificationStatus}
            />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 pb-24 lg:pb-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          {/* Today Date Header + Save Status & Account Bar */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[var(--text-muted)]">
                오늘 · 한국 표준시(KST)
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5 tabular-nums">
                {formatKoreanFullDate(todayKst)}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="planner-surface rounded-xl px-3 py-1.5">
                <SaveStatusIndicator
                  compact
                  status={saveStatus}
                  lastSavedAt={lastSavedAt}
                  errorMsg={saveErrorMsg}
                  onRetrySave={() => void handleRetrySaveClick()}
                />
              </div>

              {authReady && !user && (
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] cursor-pointer whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>로그인 · 회원가입</span>
                </button>
              )}

              {authReady && user && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  <span className="font-semibold truncate max-w-[140px]">
                    {user.displayName?.trim() || user.email}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>로그아웃</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {user && recoverableDraft && (
            <div className="planner-surface rounded-2xl px-4 py-3 border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5 min-w-0">
                <p className="font-semibold text-amber-800 dark:text-amber-200">
                  복구할 일정이 있습니다
                </p>
                <p className="text-[var(--text-secondary)]">
                  이 기기에 클라우드에 아직 반영되지 않은 변경사항(일정 {recoverableDraft.scheduleCount}개)이 임시 보관되어 있어 최신 상태를 유지했습니다.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleRecoverLocalDraft()}
                  className="px-3 py-1.5 rounded-lg font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  클라우드에 복구 저장
                </button>
                {recoverableDraft.cloudWorkspace && (
                  <button
                    type="button"
                    onClick={handleUseCloudVersion}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    클라우드 버전으로 맞춤
                  </button>
                )}
              </div>
            </div>
          )}

          {user && guestDraftOfferAvailable && (
            <div className="planner-surface rounded-2xl px-4 py-3 border border-[var(--accent-primary)]/40 flex flex-wrap items-center justify-between gap-3 text-xs">
              <p className="text-[var(--text-secondary)]">
                로그인 전에 이 기기에서 작성한 플래너 데이터가 남아 있습니다. 기존 클라우드 플래너와 별도로 계정에 추가할까요?
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleImportGuestDraft}
                  className="px-3 py-1.5 rounded-lg font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  새 플래너로 추가
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markGuestMigratedToUid(user.uid);
                    setGuestDraftOfferAvailable(false);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  닫기
                </button>
              </div>
            </div>
          )}

          {storageWarning && (
            <div className="planner-surface rounded-2xl px-4 py-3 border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200">
              <span>{storageWarning}</span>
              <button
                type="button"
                onClick={() => setStorageWarning(null)}
                className="underline cursor-pointer shrink-0"
              >
                닫기
              </button>
            </div>
          )}

          {/* AI Planner Bar (Always accessible on main views) */}
          {activeTab !== 'settings' && (
            <AiPlannerBar
              key={workspace.activePlannerId}
              todayKst={todayKst}
              selectedDate={selectedDate}
              state={state}
              onApplyProposal={handleApplyAiProposal}
              onUndoLastAiChange={() => {
                if (undoSnapshot) {
                  setState(undoSnapshot);
                  setCalendarView(undoSnapshot.design.defaultView);
                  setUndoSnapshot(null);
                }
              }}
              canUndo={Boolean(undoSnapshot)}
              onOpenNewSchedule={() => openNewScheduleFor(selectedDate)}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}

          {/* TAB: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Top Overview Strip: Today Schedules, Today Todos, Weekly Goal & Upcoming */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Today's Schedules & D-days */}
                <div className="planner-surface rounded-2xl p-5 space-y-3 min-w-0">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold">오늘의 일정</h2>
                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                      {todaySchedules.length + todayDDays.length}건
                    </span>
                  </div>
                  {todaySchedules.length === 0 && todayDDays.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] py-3">
                      오늘 예정된 일정이 없습니다.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {todayDDays.slice(0, 2).map((dd) => (
                        <button
                          key={`today-dd-${dd.id}`}
                          type="button"
                          onClick={() => setSelectedDate(dd.targetDate)}
                          className="w-full text-left p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 hover:border-amber-500 cursor-pointer flex items-center justify-between gap-2"
                        >
                          <span className="text-xs font-semibold truncate inline-flex items-center gap-1.5">
                            <Flag className="w-3 h-3 shrink-0 text-amber-600 dark:text-amber-400" />
                            <span className="truncate">
                              [{dd.category}] {dd.title}
                            </span>
                          </span>
                          <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                            {formatDDayBadge(dd.targetDate, todayKst, dd.endDate)}
                          </span>
                        </button>
                      ))}
                      {todaySchedules.slice(0, 3).map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => openEditSchedule(ev)}
                          className="w-full text-left p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--accent-primary)] cursor-pointer flex items-center justify-between gap-2"
                        >
                          <span className="text-xs font-semibold truncate">{ev.title}</span>
                          <span className="text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                            {isMultiDaySchedule(ev)
                              ? formatDateRangeKorean(ev.date, ev.endDate)
                              : formatTimeDisplay(ev.startTime, state.design.timeFormat)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Today's Todos */}
                <div className="planner-surface rounded-2xl p-5 space-y-3 min-w-0">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold">오늘의 할 일</h2>
                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                      {todayTodos.length === 0
                        ? '—'
                        : `${Math.round(
                            (todayTodos.filter((t) => t.completed).length / todayTodos.length) * 100
                          )}%`}{' '}
                      · {todayTodos.filter((t) => t.completed).length}/{todayTodos.length}
                    </span>
                  </div>
                  {todayTodos.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] py-3">
                      {state.todos.length === 0
                        ? '등록된 할 일이 없습니다.'
                        : '오늘 마감인 할 일이 없습니다.'}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {todayTodos.slice(0, 3).map((todo) => (
                        <button
                          key={todo.id}
                          type="button"
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              todos: prev.todos.map((t) =>
                                t.id === todo.id ? { ...t, completed: !t.completed } : t
                              ),
                            }))
                          }
                          className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-left cursor-pointer"
                        >
                          <span
                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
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
                          <span
                            className={`text-xs truncate ${
                              todo.completed ? 'line-through text-[var(--text-muted)]' : 'font-medium'
                            }`}
                          >
                            {todo.title}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Weekly Goal + Upcoming D-day */}
                <div className="planner-surface rounded-2xl p-5 space-y-3 min-w-0">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold">이번 주 목표 · 달성률</h2>
                    <span className="text-sm font-bold text-[var(--accent-primary)] tabular-nums">
                      {weeklyCompletionRate === null ? '—' : `${weeklyCompletionRate}%`}
                    </span>
                  </div>

                  {!editingGoal ? (
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {state.profile.weeklyGoal || '이번 주 목표를 설정해 보세요.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setGoalDraft(state.profile.weeklyGoal);
                          setEditingGoal(true);
                        }}
                        aria-label="목표 수정"
                        className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={goalDraft}
                        onChange={(e) => setGoalDraft(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setState((prev) => ({
                            ...prev,
                            profile: { ...prev.profile, weeklyGoal: goalDraft.trim() },
                          }));
                          setEditingGoal(false);
                        }}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--accent-contrast)',
                        }}
                      >
                        저장
                      </button>
                    </div>
                  )}

                  <div className="h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${weeklyCompletionRate ?? 0}%`,
                        backgroundColor: 'var(--accent-primary)',
                      }}
                    />
                  </div>

                  <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                    {upcomingDDays.length > 0 ? (
                      upcomingDDays.map((dd) => (
                        <span key={dd.id}>
                          {dd.title}{' '}
                          <strong className="text-[var(--text-primary)]">
                            {formatDDayBadge(dd.targetDate, todayKst)}
                          </strong>
                        </span>
                      ))
                    ) : (
                      <span>
                        다가오는 일정 {upcomingSchedules.length}건
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Calendar + Selected Date Side Detail */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-8 min-w-0">
                  <CalendarSection
                    todayKst={todayKst}
                    selectedDate={selectedDate}
                    onSelectDate={setSelectedDate}
                    viewMode={calendarView}
                    onChangeViewMode={handleChangeCalendarView}
                    layout={state.design.layout}
                    weekStart={state.design.weekStart}
                    timeFormat={state.design.timeFormat}
                    conflictAlertEnabled={state.notifications.conflictAlert}
                    schedules={state.schedules}
                    todos={state.todos}
                    ddays={state.ddays}
                    categoryColors={state.categoryColors}
                    onOpenNewSchedule={openNewScheduleFor}
                    onEditSchedule={openEditSchedule}
                  />
                </div>

                {/* Selected Date Detail Panel */}
                <aside className="xl:col-span-4 min-w-0 planner-surface rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
                    <div>
                      <p className="text-xs text-[var(--text-muted)]">선택한 날짜</p>
                      <h3 className="text-base font-bold tabular-nums">
                        {formatKoreanFullDate(selectedDate)}
                      </h3>
                      {selectedDayHoliday && (
                        <p className="text-xs font-semibold text-red-600 dark:text-red-400 mt-0.5">
                          공휴일 · {selectedDayHoliday.name}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openNewScheduleFor(selectedDate)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--accent-primary)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      + 일정
                    </button>
                  </div>

                  {state.notifications.conflictAlert &&
                    detectScheduleConflicts(selectedDaySchedules).length > 0 && (
                      <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300">
                        선택한 날짜에 시간이 겹치는 일정이 있습니다.
                      </div>
                    )}

                  {selectedDayDDays.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1.5">
                        <Flag className="w-3.5 h-3.5" />
                        <span>시험 및 기념일 ({selectedDayDDays.length})</span>
                      </p>
                      {selectedDayDDays.map((dd) => (
                        <div
                          key={dd.id}
                          className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1"
                        >
                          <div className="flex items-center justify-between text-[11px] tabular-nums">
                            <span className="font-semibold text-amber-800 dark:text-amber-300">
                              {dd.category}
                            </span>
                            <span className="font-bold text-[var(--accent-primary)]">
                              {formatDDayBadge(dd.targetDate, todayKst, dd.endDate)}
                            </span>
                          </div>
                          <p className="text-sm font-semibold">{dd.title}</p>
                          {isMultiDayDDay(dd) && (
                            <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                              기간: {formatDateRangeKorean(dd.targetDate, dd.endDate)}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[var(--text-secondary)]">
                      일정 ({selectedDaySchedules.length})
                    </p>
                    {selectedDaySchedules.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)] py-2">
                        등록된 일정이 없습니다.
                      </p>
                    ) : (
                      selectedDaySchedules.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => openEditSchedule(ev)}
                          className="w-full text-left p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--accent-primary)] cursor-pointer space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] tabular-nums">
                            <span>{ev.category}</span>
                            <span>
                              {formatScheduleTimeRange(
                                ev.startTime,
                                ev.endTime,
                                state.design.timeFormat
                              )}
                            </span>
                          </div>
                          {isMultiDaySchedule(ev) && (
                            <p className="text-[11px] font-semibold text-[var(--accent-primary)] inline-flex items-center gap-1 tabular-nums">
                              <CalendarRange className="w-3 h-3" />
                              <span>{formatDateRangeKorean(ev.date, ev.endDate)}</span>
                            </p>
                          )}
                          <p className="text-sm font-semibold">{ev.title}</p>
                          {ev.memo && (
                            <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                              {ev.memo}
                            </p>
                          )}
                        </button>
                      ))
                    )}
                  </div>

                  <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
                    <p className="text-xs font-semibold text-[var(--text-secondary)]">
                      해당 날짜 할 일 ({selectedDayTodos.length})
                    </p>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = quickDateTodoTitle.trim();
                        if (!trimmed) return;
                        setState((prev) => ({
                          ...prev,
                          todos: [
                            {
                              id: `todo-${Date.now()}`,
                              title: trimmed,
                              completed: false,
                              importance: 'medium',
                              dueDate: selectedDate,
                              category: '할 일',
                            },
                            ...prev.todos,
                          ],
                        }));
                        setQuickDateTodoTitle('');
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        value={quickDateTodoTitle}
                        onChange={(e) => setQuickDateTodoTitle(e.target.value)}
                        placeholder={`${formatKoreanMonthDay(selectedDate)} 할 일 추가`}
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
                      />
                      <button
                        type="submit"
                        disabled={!quickDateTodoTitle.trim()}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                        style={{
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--accent-contrast)',
                        }}
                      >
                        추가
                      </button>
                    </form>

                    {selectedDayTodos.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)] py-1">
                        마감 예정인 할 일이 없습니다.
                      </p>
                    ) : (
                      selectedDayTodos.map((t) => {
                        const isEditing = editingDateTodoId === t.id;
                        if (isEditing) {
                          return (
                            <form
                              key={t.id}
                              onSubmit={(e) => {
                                e.preventDefault();
                                const trimmed = editDateTodoTitle.trim();
                                if (!trimmed) return;
                                setState((prev) => ({
                                  ...prev,
                                  todos: prev.todos.map((item) =>
                                    item.id === t.id
                                      ? {
                                          ...item,
                                          title: trimmed,
                                          dueDate: isValidYmd(editDateTodoDue)
                                            ? editDateTodoDue
                                            : item.dueDate,
                                          importance: editDateTodoImp,
                                        }
                                      : item
                                  ),
                                }));
                                setEditingDateTodoId(null);
                              }}
                              className="p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--accent-primary)] space-y-1.5"
                            >
                              <input
                                type="text"
                                value={editDateTodoTitle}
                                onChange={(e) => setEditDateTodoTitle(e.target.value)}
                                autoFocus
                                className="w-full px-2 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium"
                              />
                              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                                <div className="flex items-center gap-1">
                                  <input
                                    type="date"
                                    value={editDateTodoDue}
                                    onChange={(e) => setEditDateTodoDue(e.target.value)}
                                    className="px-1.5 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] tabular-nums"
                                  />
                                  <select
                                    value={editDateTodoImp}
                                    onChange={(e) =>
                                      setEditDateTodoImp(e.target.value as ImportanceLevel)
                                    }
                                    className="px-1.5 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                                  >
                                    <option value="high">중요</option>
                                    <option value="medium">보통</option>
                                    <option value="low">여유</option>
                                  </select>
                                </div>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setEditingDateTodoId(null)}
                                    className="px-2 py-0.5 rounded border border-[var(--border-hairline)] cursor-pointer"
                                  >
                                    취소
                                  </button>
                                  <button
                                    type="submit"
                                    disabled={!editDateTodoTitle.trim()}
                                    className="px-2 py-0.5 rounded font-semibold cursor-pointer disabled:opacity-40"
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
                            key={t.id}
                            className="group flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setState((prev) => ({
                                  ...prev,
                                  todos: prev.todos.map((item) =>
                                    item.id === t.id
                                      ? { ...item, completed: !item.completed }
                                      : item
                                  ),
                                }))
                              }
                              className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                            >
                              <span
                                className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                  t.completed
                                    ? 'border-transparent'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                                }`}
                                style={
                                  t.completed
                                    ? {
                                        backgroundColor: 'var(--accent-primary)',
                                        color: 'var(--accent-contrast)',
                                      }
                                    : undefined
                                }
                              >
                                {t.completed && <Check className="w-3 h-3" />}
                              </span>
                              <span
                                className={`text-xs truncate ${
                                  t.completed
                                    ? 'line-through text-[var(--text-muted)]'
                                    : 'font-medium'
                                }`}
                              >
                                {t.title}
                              </span>
                            </button>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingDateTodoId(t.id);
                                  setEditDateTodoTitle(t.title);
                                  setEditDateTodoDue(t.dueDate);
                                  setEditDateTodoImp(t.importance);
                                }}
                                aria-label="할 일 수정"
                                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] opacity-75 group-hover:opacity-100 cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setState((prev) => ({
                                    ...prev,
                                    todos: prev.todos.filter((item) => item.id !== t.id),
                                  }))
                                }
                                aria-label="할 일 삭제"
                                className="p-1 text-[var(--text-muted)] hover:text-red-600 opacity-70 group-hover:opacity-100 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Upcoming 5-day peek */}
                  <div className="pt-3 border-t border-[var(--border-hairline)] space-y-1.5">
                    <p className="text-xs font-semibold text-[var(--text-secondary)]">
                      다가오는 일정
                    </p>
                    {upcomingSchedules.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">
                        예정된 일정이 없습니다.
                      </p>
                    ) : (
                      upcomingSchedules.map(({ ymd, event }) => (
                        <button
                          key={`${ymd}-${event.id}`}
                          type="button"
                          onClick={() => {
                            setSelectedDate(ymd);
                            openEditSchedule(event);
                          }}
                          className="w-full flex items-center justify-between text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] py-0.5 tabular-nums cursor-pointer text-left"
                        >
                          <span className="truncate pr-2">{event.title}</span>
                          <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                            {formatKoreanMonthDay(ymd)}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </aside>
              </div>

              {/* Active Dashboard Widgets Grid + Inline Visibility/Order Controls */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-lg font-bold tracking-tight">맞춤 생활 위젯</h2>
                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                      {visibleWidgets.length}/{state.widgets.length} 표시 중
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDashboardWidgetEditorOpen((open) => !open)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                      style={
                        dashboardWidgetEditorOpen
                          ? {
                              backgroundColor: 'var(--accent-primary)',
                              color: 'var(--accent-contrast)',
                              borderColor: 'transparent',
                            }
                          : undefined
                      }
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>
                        {dashboardWidgetEditorOpen ? '편집 완료' : '위젯 표시·순서 설정'}
                      </span>
                    </button>
                  </div>
                </div>

                {dashboardWidgetEditorOpen && (
                  <WidgetOrderManager
                    title="대시보드 위젯 구성"
                    description="위젯 표시 여부, 순서, 카드 너비를 바꾸면 즉시 반영되고 자동 저장됩니다."
                    widgets={state.widgets}
                    customWidgets={state.customWidgets}
                    compactGrid
                    allowDeleteCustom
                    onToggleVisible={handleToggleWidgetVisible}
                    onMoveOrder={handleMoveWidgetOrder}
                    onToggleSize={handleToggleWidgetSize}
                    onOpenNewCustomWidget={() => setCustomWidgetModalOpen(true)}
                    onDeleteCustomWidget={handleDeleteCustomWidget}
                  />
                )}

                {visibleWidgets.length === 0 ? (
                  <div className="planner-surface rounded-2xl p-6 text-center space-y-2">
                    <p className="text-sm font-medium text-[var(--text-secondary)]">
                      현재 대시보드에 표시 중인 위젯이 없습니다.
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      위젯 표시·순서 설정에서 D-day, 습관 트래커, 지출 기록, 메모 등 원하는 위젯을 켜 보세요.
                    </p>
                    {!dashboardWidgetEditorOpen && (
                      <button
                        type="button"
                        onClick={() => setDashboardWidgetEditorOpen(true)}
                        className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--accent-contrast)',
                        }}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>위젯 표시 설정 열기</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                    {visibleWidgets.map((w) => (
                      <div
                        key={w.id}
                        className={w.size === 'wide' ? 'md:col-span-2' : ''}
                      >
                        {renderWidgetById(w.id, w.type)}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB: CALENDAR ONLY */}
          {activeTab === 'calendar' && (
            <div className="space-y-6">
              <CalendarSection
                todayKst={todayKst}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                viewMode={calendarView}
                onChangeViewMode={handleChangeCalendarView}
                layout={state.design.layout}
                weekStart={state.design.weekStart}
                timeFormat={state.design.timeFormat}
                conflictAlertEnabled={state.notifications.conflictAlert}
                schedules={state.schedules}
                todos={state.todos}
                ddays={state.ddays}
                categoryColors={state.categoryColors}
                onOpenNewSchedule={openNewScheduleFor}
                onEditSchedule={openEditSchedule}
              />
            </div>
          )}

          {/* TAB: ALL LIFE WIDGETS */}
          {activeTab === 'widgets' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold">생활 관리 위젯 모음</h2>
                  <p className="text-sm text-[var(--text-secondary)] mt-0.5">
                    활성화한 위젯과 사용자 정의 위젯을 한곳에서 관리합니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCustomWidgetModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>사용자 정의 위젯 추가</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                {state.widgets.map((w) => (
                  <div
                    key={w.id}
                    className={w.size === 'wide' ? 'md:col-span-2' : ''}
                  >
                    {renderWidgetById(w.id, w.type)}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: SETTINGS */}
          {activeTab === 'settings' && (
            <SettingsView
              workspace={workspace}
              state={state}
              draftDesign={effectiveDesign}
              draftWidgets={effectiveWidgets}
              draftCategoryColors={effectiveCategoryColors}
              hasUnsavedCustomization={hasUnsavedCustomization}
              justSavedNotice={justSavedCustomizationNotice}
              onUpdateDesign={(patch) => {
                setJustSavedCustomizationNotice(null);
                setCustomizationDraft((prev) =>
                  prev
                    ? { ...prev, design: { ...prev.design, ...patch } }
                    : {
                        design: { ...state.design, ...patch },
                        widgets: state.widgets,
                        categoryColors: state.categoryColors,
                      }
                );
              }}
              onUpdateCategoryColor={(category, color) => {
                setJustSavedCustomizationNotice(null);
                setCustomizationDraft((prev) =>
                  prev
                    ? {
                        ...prev,
                        categoryColors: { ...prev.categoryColors, [category]: color },
                      }
                    : {
                        design: state.design,
                        widgets: state.widgets,
                        categoryColors: { ...state.categoryColors, [category]: color },
                      }
                );
              }}
              onApplyCustomization={() => {
                if (!customizationDraft) return;
                setCalendarView(customizationDraft.design.defaultView);
                setState((prev) => ({
                  ...prev,
                  design: customizationDraft.design,
                  widgets: customizationDraft.widgets,
                  categoryColors: customizationDraft.categoryColors,
                }));
                setJustSavedCustomizationNotice(
                  '커스터마이징 설정을 적용하고 저장했습니다.'
                );
              }}
              onCancelCustomization={() => {
                setCustomizationDraft({
                  design: state.design,
                  widgets: state.widgets,
                  categoryColors: state.categoryColors,
                });
                setJustSavedCustomizationNotice(
                  '변경사항을 취소하고 마지막 저장 설정으로 복원했습니다.'
                );
              }}
              onResetCustomization={() => {
                const fresh = createInitialPlannerState(todayKst);
                const existingCustomPlacements = state.widgets.filter(
                  (w) => w.type === 'custom'
                );
                const resetWidgets: WidgetPlacement[] = [
                  ...existingCustomPlacements,
                  ...fresh.widgets,
                ];
                setCustomizationDraft({
                  design: fresh.design,
                  widgets: resetWidgets,
                  categoryColors: fresh.categoryColors,
                });
                setCalendarView(fresh.design.defaultView);
                setState((prev) => ({
                  ...prev,
                  design: fresh.design,
                  categoryColors: fresh.categoryColors,
                  widgets: resetWidgets,
                }));
                setJustSavedCustomizationNotice(
                  '디자인·색상·글꼴·위젯 배치만 초기화했습니다. 등록된 일정과 기록은 그대로 보존됩니다.'
                );
              }}
              onUpdateProfile={(patch) =>
                setState((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, ...patch },
                }))
              }
              onUpdateNotifications={(patch) =>
                setState((prev) => ({
                  ...prev,
                  notifications: { ...prev.notifications, ...patch },
                }))
              }
              onToggleWidgetVisible={(wid) => {
                setJustSavedCustomizationNotice(null);
                setCustomizationDraft((prev) => {
                  const base = prev ?? {
                    design: state.design,
                    widgets: state.widgets,
                    categoryColors: state.categoryColors,
                  };
                  return {
                    ...base,
                    widgets: base.widgets.map((w) =>
                      w.id === wid ? { ...w, visible: !w.visible } : w
                    ),
                  };
                });
              }}
              onMoveWidgetOrder={(index, direction) => {
                setJustSavedCustomizationNotice(null);
                setCustomizationDraft((prev) => {
                  const base = prev ?? {
                    design: state.design,
                    widgets: state.widgets,
                    categoryColors: state.categoryColors,
                  };
                  const arr = [...base.widgets];
                  const targetIdx = index + direction;
                  if (targetIdx < 0 || targetIdx >= arr.length) return base;
                  const [moved] = arr.splice(index, 1);
                  arr.splice(targetIdx, 0, moved);
                  return { ...base, widgets: arr };
                });
              }}
              onToggleWidgetSize={(wid) => {
                setJustSavedCustomizationNotice(null);
                setCustomizationDraft((prev) => {
                  const base = prev ?? {
                    design: state.design,
                    widgets: state.widgets,
                    categoryColors: state.categoryColors,
                  };
                  return {
                    ...base,
                    widgets: base.widgets.map((w) =>
                      w.id === wid
                        ? { ...w, size: w.size === 'wide' ? 'compact' : 'wide' }
                        : w
                    ),
                  };
                });
              }}
              onOpenNewCustomWidget={() => setCustomWidgetModalOpen(true)}
              onDeleteCustomWidget={handleDeleteCustomWidget}
              onCreateBlankPlanner={(name) => handleCreateBlankPlanner({ name })}
              onSwitchPlanner={handleSwitchPlanner}
              onRenamePlanner={handleRenamePlanner}
              onDeletePlanner={handleDeletePlanner}
              onImportBackup={(imported) => {
                if (imported.kind === 'workspace') {
                  persistLocalForCurrentSession(imported.workspace);
                  setWorkspace(imported.workspace);
                  const active = getActivePlannerRecord(imported.workspace);
                  setCalendarView(active.data.design.defaultView);
                  setCustomizationDraft({
                    design: active.data.design,
                    widgets: active.data.widgets,
                    categoryColors: active.data.categoryColors,
                  });
                  setSelectedDate(todayKst);
                  setUndoSnapshot(null);
                  setEditingGoal(false);
                  setGoalDraft(active.data.profile.weeklyGoal);
                } else {
                  const { nextWorkspace, newPlanner } = createBlankPlannerInWorkspace(
                    workspace,
                    {
                      name: '가져온 플래너',
                      patchData: () => ({ ...imported.state, stage: 'app' }),
                    }
                  );
                  persistLocalForCurrentSession(nextWorkspace);
                  setWorkspace(nextWorkspace);
                  setCalendarView(newPlanner.data.design.defaultView);
                  setCustomizationDraft({
                    design: newPlanner.data.design,
                    widgets: newPlanner.data.widgets,
                    categoryColors: newPlanner.data.categoryColors,
                  });
                  setSelectedDate(todayKst);
                  setUndoSnapshot(null);
                  setEditingGoal(false);
                  setGoalDraft(newPlanner.data.profile.weeklyGoal);
                }
              }}
              onRestartOnboarding={() =>
                setWorkspace((prev) => ({ ...prev, stage: 'onboarding' }))
              }
              user={user}
              saveStatus={saveStatus}
              lastSavedAt={lastSavedAt}
              saveErrorMsg={saveErrorMsg}
              guestDraftAvailable={guestDraftOfferAvailable}
              onRetrySave={() => void handleRetrySaveClick()}
              onOpenAuth={openAuthModal}
              onImportGuestDraft={handleImportGuestDraft}
            />
          )}
        </div>
        <div className="mt-8">
          <SiteFooter maxWidthClass="max-w-[1200px]" />
        </div>
      </main>

      {/* Mobile Bottom Navigation (<= 15% viewport height) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] grid grid-cols-4 h-14"
        aria-label="모바일 하단 내비게이션"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] cursor-pointer ${
                active ? 'font-bold' : 'text-[var(--text-secondary)]'
              }`}
              style={active ? { color: 'var(--accent-primary)' } : undefined}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Overlays */}
      <ScheduleModal
        isOpen={scheduleModalOpen}
        initialDate={scheduleModalDate}
        initialStartTime={scheduleStartTime}
        initialEndTime={scheduleEndTime}
        editingEvent={editingSchedule}
        allSchedules={state.schedules}
        categoryColors={state.categoryColors}
        onSave={(event, updatedCategoryColor) => {
          setState((prev) => {
            const exists = prev.schedules.some((s) => s.id === event.id);
            const nextSchedules = exists
              ? prev.schedules.map((s) => (s.id === event.id ? event : s))
              : [...prev.schedules, event];
            const nextColors = updatedCategoryColor
              ? {
                  ...prev.categoryColors,
                  [updatedCategoryColor.name]: updatedCategoryColor.color,
                }
              : prev.categoryColors;
            return {
              ...prev,
              schedules: nextSchedules,
              categoryColors: nextColors,
            };
          });
        }}
        onDelete={(id) =>
          setState((prev) => ({
            ...prev,
            schedules: prev.schedules.filter((s) => s.id !== id),
          }))
        }
        onClose={() => setScheduleModalOpen(false)}
      />

      <NewCustomWidgetModal
        isOpen={customWidgetModalOpen}
        onClose={() => setCustomWidgetModalOpen(false)}
        onCreate={(cw) => {
          const newPlacement: WidgetPlacement = {
            id: cw.id,
            type: 'custom',
            visible: true,
            size: 'compact',
          };
          setState((prev) => ({
            ...prev,
            customWidgets: [cw, ...prev.customWidgets],
            widgets: [newPlacement, ...prev.widgets],
          }));
          setCustomizationDraft((prev) =>
            prev ? { ...prev, widgets: [newPlacement, ...prev.widgets] } : null
          );
        }}
      />

      <QuietFocusOverlay
        isOpen={quietFocusOpen}
        onClose={() => setQuietFocusOpen(false)}
        plannerId={activePlanner.plannerId}
        todayKst={todayKst}
        focusEntries={state.focusEntries}
        oneThingTitle={todayOneThingTitle}
        onAddEntry={(entry) =>
          setState((prev) => ({
            ...prev,
            focusEntries: [...prev.focusEntries, entry],
          }))
        }
        onUpdateEntry={(updated) =>
          setState((prev) => ({
            ...prev,
            focusEntries: prev.focusEntries.map((f) =>
              f.id === updated.id ? updated : f
            ),
          }))
        }
      />

      <CommandPaletteModal
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        state={state}
        selectedDate={selectedDate}
        onJumpToDateAndTab={(dateYmd, tab) => {
          setSelectedDate(dateYmd);
          if (tab) setActiveTab(tab);
        }}
        onEditSchedule={(ev) => openEditSchedule(ev)}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onOpenNewSchedule={(dateYmd) => openNewScheduleFor(dateYmd)}
        onOpenQuietFocus={() => setQuietFocusOpen(true)}
        onToggleDarkTheme={() => {
          const nextTheme = effectiveDesign.theme === 'dark' ? 'cream' : 'dark';
          if (activeTab === 'settings' && customizationDraft) {
            setCustomizationDraft((prev) =>
              prev ? { ...prev, design: { ...prev.design, theme: nextTheme } } : prev
            );
          } else {
            setState((prev) => ({
              ...prev,
              design: { ...prev.design, theme: nextTheme },
            }));
          }
        }}
      />

      {authModalElement}
    </div>
  );
}

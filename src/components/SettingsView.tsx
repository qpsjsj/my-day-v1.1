import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  FolderPlus,
  Pencil,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { CloudSaveStatus, SaveStatusIndicator } from './AccountControls';
import {
  AccentId,
  CalendarViewMode,
  CategoryColorMap,
  DesignSettings,
  LayoutStyle,
  NotificationSettings,
  PlannerRecord,
  PlannerState,
  PlannerWorkspace,
  ThemeId,
  UserProfile,
  WidgetPlacement,
} from '../types/planner';
import {
  ACCENT_OPTIONS,
  FONT_OPTIONS,
  THEME_OPTIONS,
} from '../utils/sampleData';
import { isValidHhmm } from '../utils/dateKst';
import { validateImportedBackup } from '../utils/storage';
import { WidgetOrderManager } from './WidgetOrderManager';

interface SettingsViewProps {
  workspace: PlannerWorkspace;
  state: PlannerState;
  draftDesign: DesignSettings;
  draftWidgets: WidgetPlacement[];
  draftCategoryColors: CategoryColorMap;
  hasUnsavedCustomization: boolean;
  justSavedNotice: string | null;
  onUpdateDesign: (patch: Partial<DesignSettings>) => void;
  onUpdateCategoryColor: (category: string, color: string) => void;
  onApplyCustomization: () => void;
  onCancelCustomization: () => void;
  onResetCustomization: () => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onUpdateNotifications: (patch: Partial<NotificationSettings>) => void;
  onToggleWidgetVisible: (id: string) => void;
  onMoveWidgetOrder: (index: number, direction: -1 | 1) => void;
  onToggleWidgetSize: (id: string) => void;
  onOpenNewCustomWidget: () => void;
  onDeleteCustomWidget: (id: string) => void;
  onCreateBlankPlanner: (name?: string) => void;
  onSwitchPlanner: (plannerId: string) => void;
  onRenamePlanner: (plannerId: string, name: string) => void;
  onDeletePlanner: (plannerId: string) => { ok: boolean; error?: string };
  onImportBackup: (
    result:
      | { kind: 'workspace'; workspace: PlannerWorkspace }
      | { kind: 'single'; state: PlannerState }
  ) => void;
  onRestartOnboarding: () => void;
  user?: User | null;
  saveStatus?: CloudSaveStatus;
  lastSavedAt?: string | null;
  saveErrorMsg?: string | null;
  guestDraftAvailable?: boolean;
  onRetrySave?: () => void;
  onOpenAuth?: (mode: 'login' | 'signup', reason?: string) => void;
  onImportGuestDraft?: () => void;
}

const PRESET_CATEGORY_SWATCHES = [
  '#4F7760',
  '#3B6E8C',
  '#B5634D',
  '#6E5FA8',
  '#8A6D3B',
  '#2E5A44',
  '#475569',
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  workspace,
  state,
  draftDesign,
  draftWidgets,
  draftCategoryColors,
  hasUnsavedCustomization,
  justSavedNotice,
  onUpdateDesign,
  onUpdateCategoryColor,
  onApplyCustomization,
  onCancelCustomization,
  onResetCustomization,
  onUpdateProfile,
  onUpdateNotifications,
  onToggleWidgetVisible,
  onMoveWidgetOrder,
  onToggleWidgetSize,
  onOpenNewCustomWidget,
  onDeleteCustomWidget,
  onCreateBlankPlanner,
  onSwitchPlanner,
  onRenamePlanner,
  onDeletePlanner,
  onImportBackup,
  onRestartOnboarding,
  user = null,
  saveStatus = 'guest',
  lastSavedAt = null,
  saveErrorMsg = null,
  guestDraftAvailable = false,
  onRetrySave,
  onOpenAuth,
  onImportGuestDraft,
}) => {
  const activePlanner: PlannerRecord | undefined = workspace.planners.find(
    (p) => p.plannerId === workspace.activePlannerId
  );
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingPlannerId, setEditingPlannerId] = useState<string | null>(null);
  const [editingPlannerName, setEditingPlannerName] = useState('');
  const [plannerError, setPlannerError] = useState('');
  const [plannerSuccess, setPlannerSuccess] = useState('');
  const [plannerNameDraft, setPlannerNameDraft] = useState(activePlanner?.name || '');
  const [backupMessage, setBackupMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setPlannerNameDraft(activePlanner?.name || '');
    setConfirmDeleteId(null);
    setConfirmResetOpen(false);
    setEditingPlannerId(null);
    setPlannerError('');
  }, [workspace.activePlannerId, activePlanner?.name]);

  const submitPlannerRename = (plannerId: string, rawName: string) => {
    const trimmed = rawName.trim();
    if (!trimmed) {
      setPlannerSuccess('');
      setPlannerError('플래너 이름을 한 글자 이상 입력해 주세요.');
      return;
    }
    onRenamePlanner(plannerId, trimmed);
    setPlannerError('');
    setEditingPlannerId(null);
    setPlannerSuccess(`'${trimmed}'(으)로 플래너 이름을 저장했습니다.`);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `haruon-planner-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage({
      type: 'success',
      text: '백업 파일(haruon-planner-backup.json)을 내려받았습니다.',
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setBackupMessage({
        type: 'error',
        text: '파일 크기가 너무 큽니다. 2MB 이하의 백업 JSON 파일을 선택해 주세요.',
      });
      return;
    }
    try {
      const text = await file.text();
      const result = validateImportedBackup(text);
      if (!result.ok) {
        setBackupMessage({ type: 'error', text: result.error });
        return;
      }
      if (result.kind === 'workspace') {
        onImportBackup({ kind: 'workspace', workspace: result.workspace });
        setBackupMessage({
          type: 'success',
          text: `전체 플래너(${result.workspace.planners.length}개) 백업을 복원했습니다.`,
        });
      } else {
        onImportBackup({ kind: 'single', state: result.state });
        setBackupMessage({
          type: 'success',
          text: '백업 플래너를 새 플래너로 추가해 복원했습니다.',
        });
      }
    } catch {
      setBackupMessage({
        type: 'error',
        text: '백업 파일을 읽는 중 오류가 발생했습니다.',
      });
    }
  };

  const activeTheme =
    THEME_OPTIONS.find((t) => t.id === draftDesign.theme) ?? THEME_OPTIONS[0];
  const activeAccent =
    ACCENT_OPTIONS.find((a) => a.id === draftDesign.accent) ?? ACCENT_OPTIONS[0];
  const activeFont =
    FONT_OPTIONS.find((f) => f.id === draftDesign.font) ?? FONT_OPTIONS[0];
  const categoryKeys = Object.keys(draftCategoryColors);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">HARUON.하루온 커스터마이징</h2>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            테마·색상·글꼴·위젯 구성을 실시간으로 미리보고 저장하거나, 언제든 이전 상태·초기값으로 되돌릴 수 있습니다.
          </p>
        </div>

        <div className="planner-surface rounded-xl px-4 py-2.5 flex items-center gap-3 text-xs">
          <span
            className="w-3.5 h-3.5 rounded-full shrink-0"
            style={{
              backgroundColor: activeTheme.isDark
                ? activeAccent.darkPrimary
                : activeAccent.primary,
            }}
          />
          <span className="font-semibold">
            {activeTheme.label} · {activeAccent.label}
          </span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className={`text-[var(--text-secondary)] ${activeFont.className}`}>
            {activeFont.label}
          </span>
        </div>
      </div>

      {/* Live Preview Action Bar (Apply / Cancel / Safe Reset) */}
      <div
        className={`sticky top-14 lg:top-4 z-20 planner-surface rounded-2xl p-4 border transition-colors ${
          hasUnsavedCustomization
            ? 'border-[var(--accent-primary)]'
            : 'border-[var(--border-hairline)]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
              {hasUnsavedCustomization
                ? '실시간 미리보기 적용 중 (아직 저장되지 않은 변경사항이 있습니다)'
                : justSavedNotice || '현재 저장된 커스터마이징 설정이 적용되어 있습니다'}
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              {hasUnsavedCustomization
                ? '‘적용 및 저장’을 누르면 영구 반영되며, ‘변경 취소’ 시 저장된 기존 설정으로 복원됩니다.'
                : '옵션을 변경하면 새로고침 없이 전체 화면에 즉시 미리보기가 반영됩니다.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!hasUnsavedCustomization}
              onClick={onCancelCustomization}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>변경 취소</span>
            </button>

            <button
              type="button"
              disabled={!hasUnsavedCustomization}
              onClick={onApplyCustomization}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-45 cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
              }}
            >
              <Save className="w-3.5 h-3.5" />
              <span>적용 및 저장</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmResetOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>초기화</span>
            </button>
          </div>
        </div>

        {confirmResetOpen && (
          <div className="mt-3 pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              디자인(테마·강조색·글꼴·레이아웃·카테고리 색상) 및 기본 위젯 배치만 초기값으로 되돌립니다.
              <strong className="text-[var(--text-primary)]">
                {' '}일정, 할 일, 습관, D-day, 집중·회고 기록과 직접 만든 위젯은 삭제되지 않습니다.
              </strong>
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onResetCustomization();
                  setConfirmResetOpen(false);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                }}
              >
                커스터마이징 초기화 확인
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs border border-[var(--border-hairline)] bg-[var(--bg-canvas)] cursor-pointer"
              >
                취소
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Design & Calendar Settings */}
        <div className="lg:col-span-7 space-y-6">
          <section className="planner-surface rounded-2xl p-5 sm:p-6 space-y-5">
            <h3 className="text-base font-bold">테마 · 색상 · 글꼴</h3>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">
                테마 배경
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {THEME_OPTIONS.map((t) => {
                  const selected = draftDesign.theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onUpdateDesign({ theme: t.id as ThemeId })}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                        selected
                          ? 'ring-2 ring-[var(--accent-primary)] border-transparent bg-[var(--bg-canvas)]'
                          : 'border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-4 h-4 rounded border border-[var(--border-hairline)] shrink-0"
                          style={{ backgroundColor: t.swatchBg }}
                        />
                        <span className="text-xs font-semibold truncate">{t.label}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">
                강조 색상
              </label>
              <div className="flex flex-wrap gap-2">
                {ACCENT_OPTIONS.map((a) => {
                  const selected = draftDesign.accent === a.id;
                  const swatchColor = activeTheme.isDark ? a.darkPrimary : a.primary;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => onUpdateDesign({ accent: a.id as AccentId })}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                        selected
                          ? 'border-[var(--text-primary)] font-semibold bg-[var(--bg-subtle)]'
                          : 'border-[var(--border-hairline)]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: swatchColor }}
                      />
                      <span>{a.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  글꼴 선택 (상업·개인 무료 OFL 한글 지원 서체)
                </label>
                <span className="text-[11px] text-[var(--text-muted)]">
                  선택 즉시 전체 화면에 반영
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {FONT_OPTIONS.map((f) => {
                  const selected = draftDesign.font === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onUpdateDesign({ font: f.id })}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        selected
                          ? 'ring-2 ring-[var(--accent-primary)] border-transparent bg-[var(--bg-canvas)]'
                          : 'border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--text-primary)]">
                          {f.label}
                        </span>
                        {selected && (
                          <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                        )}
                      </div>
                      <p className={`text-sm font-medium mt-1.5 ${f.className}`}>
                        {f.sample}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-1 truncate">
                        {f.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category Colors */}
            <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  일정 카테고리 색상
                </label>
                <span className="text-[11px] text-[var(--text-muted)]">
                  달력과 일정 카드에 반영
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {categoryKeys.map((cat) => {
                  const currentColor = draftCategoryColors[cat] || '#52735F';
                  return (
                    <div
                      key={cat}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: currentColor }}
                        />
                        <span className="text-xs font-semibold truncate">{cat}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {PRESET_CATEGORY_SWATCHES.slice(0, 5).map((swatch) => (
                          <button
                            key={`${cat}-${swatch}`}
                            type="button"
                            onClick={() => onUpdateCategoryColor(cat, swatch)}
                            aria-label={`${cat} 색상을 ${swatch}로 변경`}
                            className={`w-4 h-4 rounded-full cursor-pointer border ${
                              currentColor.toLowerCase() === swatch.toLowerCase()
                                ? 'ring-2 ring-[var(--text-primary)] border-transparent'
                                : 'border-[var(--border-hairline)]'
                            }`}
                            style={{ backgroundColor: swatch }}
                          />
                        ))}
                        <input
                          type="color"
                          value={currentColor}
                          onChange={(e) => onUpdateCategoryColor(cat, e.target.value)}
                          aria-label={`${cat} 사용자 지정 색상`}
                          className="w-5 h-5 rounded border border-[var(--border-hairline)] bg-transparent cursor-pointer p-0"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="planner-surface rounded-2xl p-5 sm:p-6 space-y-5">
            <h3 className="text-base font-bold">달력 레이아웃 및 표시 방식</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">
                  달력 레이아웃
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-subtle)]">
                  {(
                    [
                      { id: 'simple', label: '심플형' },
                      { id: 'diary', label: '다이어리형' },
                      { id: 'timetable', label: '시간표형' },
                    ] as Array<{ id: LayoutStyle; label: string }>
                  ).map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => onUpdateDesign({ layout: l.id })}
                      className={`py-1.5 rounded-lg text-xs cursor-pointer ${
                        draftDesign.layout === l.id
                          ? 'bg-[var(--bg-surface)] font-semibold shadow-xs'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">
                  기본 달력 보기
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-subtle)]">
                  {(
                    [
                      { id: 'month', label: '월간' },
                      { id: 'week', label: '주간' },
                      { id: 'day', label: '일간' },
                    ] as Array<{ id: CalendarViewMode; label: string }>
                  ).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onUpdateDesign({ defaultView: v.id })}
                      className={`py-1.5 rounded-lg text-xs cursor-pointer ${
                        draftDesign.defaultView === v.id
                          ? 'bg-[var(--bg-surface)] font-semibold shadow-xs'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">
                  주간 시작 요일
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-subtle)]">
                  <button
                    type="button"
                    onClick={() => onUpdateDesign({ weekStart: 'sunday' })}
                    className={`py-1.5 rounded-lg text-xs cursor-pointer ${
                      draftDesign.weekStart === 'sunday'
                        ? 'bg-[var(--bg-surface)] font-semibold shadow-xs'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    일요일 시작 (일~토)
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateDesign({ weekStart: 'monday' })}
                    className={`py-1.5 rounded-lg text-xs cursor-pointer ${
                      draftDesign.weekStart === 'monday'
                        ? 'bg-[var(--bg-surface)] font-semibold shadow-xs'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    월요일 시작 (월~일)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">
                  시간 표시 방식
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-subtle)]">
                  <button
                    type="button"
                    onClick={() => onUpdateDesign({ timeFormat: '24h' })}
                    className={`py-1.5 rounded-lg text-xs cursor-pointer ${
                      draftDesign.timeFormat === '24h'
                        ? 'bg-[var(--bg-surface)] font-semibold shadow-xs'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    24시간제
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateDesign({ timeFormat: '12h' })}
                    className={`py-1.5 rounded-lg text-xs cursor-pointer ${
                      draftDesign.timeFormat === '12h'
                        ? 'bg-[var(--bg-surface)] font-semibold shadow-xs'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    12시간제
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Notifications & Profile */}
          <section className="planner-surface rounded-2xl p-5 sm:p-6 space-y-5">
            <h3 className="text-base font-bold">알림 및 사용자 프로필</h3>

            <div className="space-y-3">
              <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                <span>일정 시간 충돌 경고 표시</span>
                <input
                  type="checkbox"
                  checked={state.notifications.conflictAlert}
                  onChange={(e) =>
                    onUpdateNotifications({ conflictAlert: e.target.checked })
                  }
                  className="w-4 h-4 accent-[var(--accent-primary)]"
                />
              </label>
              <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                <span>마감 임박 할 일 · D-day 알림 표시</span>
                <input
                  type="checkbox"
                  checked={state.notifications.deadlineAlert}
                  onChange={(e) =>
                    onUpdateNotifications({ deadlineAlert: e.target.checked })
                  }
                  className="w-4 h-4 accent-[var(--accent-primary)]"
                />
              </label>
              <div className="flex items-center justify-between gap-3 text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={state.notifications.dailySummary}
                    onChange={(e) =>
                      onUpdateNotifications({ dailySummary: e.target.checked })
                    }
                    className="w-4 h-4 accent-[var(--accent-primary)]"
                  />
                  <span>하루 요약 기준 시간</span>
                </label>
                <input
                  type="time"
                  value={state.notifications.summaryTime}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (isValidHhmm(val)) {
                      onUpdateNotifications({ summaryTime: val });
                    }
                  }}
                  aria-label="하루 요약 기준 시간"
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[var(--text-secondary)] mb-1">
                  생활 유형
                </label>
                <select
                  value={state.profile.lifestyle}
                  onChange={(e) =>
                    onUpdateProfile({
                      lifestyle: e.target.value as UserProfile['lifestyle'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                >
                  {['학생', '대학생', '직장인', '프리랜서', '취업 준비생', '기타'].map(
                    (l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[var(--text-secondary)] mb-1">
                  연령대
                </label>
                <select
                  value={state.profile.ageGroup}
                  onChange={(e) =>
                    onUpdateProfile({
                      ageGroup: e.target.value as UserProfile['ageGroup'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                >
                  {['10대 이하', '10대', '20대', '30대', '40대', '50대 이상'].map(
                    (a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>
          </section>
        </div>

        {/* Widget Management & Data Controls */}
        <div className="lg:col-span-5 space-y-6">
          <WidgetOrderManager
            title="대시보드 위젯 표시 및 순서"
            description="순서를 바꾸거나 위젯을 숨겨도 기존에 작성한 기록 데이터는 삭제되지 않습니다."
            widgets={draftWidgets}
            customWidgets={state.customWidgets}
            allowDeleteCustom
            onToggleVisible={onToggleWidgetVisible}
            onMoveOrder={onMoveWidgetOrder}
            onToggleSize={onToggleWidgetSize}
            onOpenNewCustomWidget={onOpenNewCustomWidget}
            onDeleteCustomWidget={onDeleteCustomWidget}
          />

          <section className="planner-surface rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold">플래너 목록 및 데이터 분리 관리</h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  각 플래너는 고유 ID로 일정·할 일·메모·테마가 독립 저장됩니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onCreateBlankPlanner()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>빈 플래너 만들기</span>
              </button>
            </div>

            {activePlanner && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={plannerNameDraft}
                  onChange={(e) => {
                    setPlannerNameDraft(e.target.value);
                    if (plannerError) setPlannerError('');
                    if (plannerSuccess) setPlannerSuccess('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      submitPlannerRename(activePlanner.plannerId, plannerNameDraft);
                    }
                  }}
                  aria-label="현재 플래너 이름"
                  placeholder="현재 플래너 이름 입력"
                  maxLength={40}
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                />
                <button
                  type="button"
                  onClick={() => submitPlannerRename(activePlanner.plannerId, plannerNameDraft)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] cursor-pointer shrink-0"
                >
                  이름 저장
                </button>
              </div>
            )}

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {workspace.planners.map((p) => {
                const isActive = p.plannerId === workspace.activePlannerId;
                const isConfirmingDelete = confirmDeleteId === p.plannerId;
                const isEditingRow = editingPlannerId === p.plannerId;
                return (
                  <div
                    key={p.plannerId}
                    className={`rounded-xl border p-3 space-y-2 ${
                      isActive
                        ? 'border-[var(--accent-primary)] bg-[var(--bg-canvas)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                    }`}
                  >
                    {isEditingRow ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingPlannerName}
                          onChange={(e) => setEditingPlannerName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              submitPlannerRename(p.plannerId, editingPlannerName);
                            } else if (e.key === 'Escape') {
                              setEditingPlannerId(null);
                              setPlannerError('');
                            }
                          }}
                          aria-label={`${p.name} 새 이름`}
                          maxLength={40}
                          autoFocus
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-surface)] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => submitPlannerRename(p.plannerId, editingPlannerName)}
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
                          onClick={() => {
                            setEditingPlannerId(null);
                            setPlannerError('');
                          }}
                          aria-label="이름 변경 취소"
                          className="p-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSwitchPlanner(p.plannerId)}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            {isActive && (
                              <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                            )}
                            <span className="text-xs font-semibold truncate">{p.name}</span>
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                            일정 {p.data.schedules.length}건 · 할 일 {p.data.todos.length}건 · 메모{' '}
                            {p.data.notes.length}건
                          </p>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setPlannerError('');
                              setPlannerSuccess('');
                              setConfirmDeleteId(null);
                              setEditingPlannerId(p.plannerId);
                              setEditingPlannerName(p.name);
                            }}
                            aria-label={`${p.name} 이름 변경`}
                            title="플래너 이름 변경"
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setPlannerError('');
                              setPlannerSuccess('');
                              setEditingPlannerId(null);
                              setConfirmDeleteId(p.plannerId);
                            }}
                            aria-label={`${p.name} 삭제`}
                            disabled={workspace.planners.length <= 1}
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-600 disabled:opacity-35 cursor-pointer"
                            title={
                              workspace.planners.length <= 1
                                ? '최소 1개의 플래너가 필요합니다'
                                : '이 플래너 삭제'
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}

                    {isConfirmingDelete && (
                      <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 space-y-2">
                        <p className="text-[11px] text-red-700 dark:text-red-300 font-medium">
                          &apos;{p.name}&apos; 플래너와 해당 일정·메모만 삭제됩니다. 다른 플래너는 보존됩니다.
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const res = onDeletePlanner(p.plannerId);
                              if (!res.ok && res.error) {
                                setPlannerError(res.error);
                              }
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1 rounded bg-red-600 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            삭제 확인
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 rounded text-[11px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] cursor-pointer"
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

            {plannerSuccess && (
              <p className="text-xs font-medium text-[var(--accent-primary)]">{plannerSuccess}</p>
            )}
            {plannerError && (
              <p className="text-xs text-red-600 dark:text-red-400">{plannerError}</p>
            )}
          </section>

          <section className="planner-surface rounded-2xl p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-bold">데이터 저장 · 복원 및 맞춤 마법사</h3>
            <p className="text-xs text-[var(--text-muted)]">
              {user
                ? '모든 플래너 변경 내용은 계정 클라우드(Firestore)에 자동 저장되며, JSON 파일로 백업하거나 복원할 수 있습니다.'
                : '현재 게스트 모드에서는 이 브라우저에만 임시 저장됩니다. 로그인하면 모든 기기에서 동기화할 수 있습니다.'}
            </p>

            <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2">
              <SaveStatusIndicator
                status={saveStatus}
                lastSavedAt={lastSavedAt}
                errorMsg={saveErrorMsg}
                onRetrySave={onRetrySave}
              />
              {!user && onOpenAuth && (
                <p className="text-[11px] text-[var(--text-muted)]">
                  계정에 저장하려면{' '}
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="text-[var(--accent-primary)] font-semibold hover:underline cursor-pointer"
                  >
                    로그인 또는 회원가입
                  </button>
                  을 진행해 주세요.
                </p>
              )}
            </div>

            {user && guestDraftAvailable && onImportGuestDraft && (
              <div className="p-3 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)] space-y-2">
                <p className="text-xs font-semibold">
                  로그인 전 이 기기에서 작성한 플래너 데이터가 있습니다.
                </p>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  기존 클라우드 플래너를 덮어쓰지 않고 새 플래너로 안전하게 계정에 추가할 수 있습니다.
                </p>
                <button
                  type="button"
                  onClick={onImportGuestDraft}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  이 기기 플래너 계정에 추가하기
                </button>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
              aria-label="백업 JSON 파일 선택"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>백업 JSON 내보내기</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>백업 JSON 복원</span>
              </button>

              <button
                type="button"
                onClick={onRestartOnboarding}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>새 맞춤 플래너 마법사 열기</span>
              </button>
            </div>

            {backupMessage && (
              <p
                className={`text-xs font-medium ${
                  backupMessage.type === 'error'
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-[var(--accent-primary)]'
                }`}
              >
                {backupMessage.text}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

import React, { useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileUp,
  History,
  Lock,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Trip } from '../types/travel';
import { AI_IMPORT_PROMPT } from '../utils/importMarkdown';
import { getShareUrl } from '../utils/liff';
import { useVisualViewportModal } from '../hooks/useVisualViewportModal';
import { ConfirmDialog } from './ConfirmDialog';

interface HeaderProps {
  trips: Trip[];
  activeTrip: Trip | null;
  editMode: boolean;
  showComments?: boolean;
  syncStatus: 'local' | 'syncing' | 'synced' | 'offline';
  onSelectTrip: (tripId: string) => void;
  onToggleEditMode: () => void;
  onToggleShowComments?: () => void;
  onCreateTrip: (title: string, datesLabel: string) => void;
  onUpdateTripMeta: (title: string, datesLabel: string) => void;
  onArchiveTrip: (tripId: string, archived: boolean) => void;
  onUpdateShareToken: (tripId: string, token: string | undefined) => void;
  onPreviewShare?: () => void;
  onOpenHistory?: () => void;
  onDeleteTrip: (tripId?: string) => void;
  onImportMarkdown: (content: string) => void;
  onRestoreBackup: (trips: Trip[]) => void;
  onResetSeeds: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  trips,
  activeTrip,
  editMode,
  showComments = true,
  syncStatus,
  onSelectTrip,
  onToggleEditMode,
  onToggleShowComments,
  onCreateTrip,
  onUpdateTripMeta,
  onArchiveTrip,
  onUpdateShareToken,
  onPreviewShare,
  onOpenHistory,
  onDeleteTrip,
  onImportMarkdown,
  onRestoreBackup,
  onResetSeeds,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showNewModal, setShowNewModal] = useState(false);
  const [showEditMeta, setShowEditMeta] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const importModalVp = useVisualViewportModal(showImportModal);
  const tripMetaVp = useVisualViewportModal(showNewModal || showEditMeta);
  const [showTools, setShowTools] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description?: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newDates, setNewDates] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sortByUpdatedDesc = (list: Trip[]) =>
    [...list].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

  const activeTrips = sortByUpdatedDesc(trips.filter((t) => !t.archived));
  const archivedTrips = sortByUpdatedDesc(trips.filter((t) => t.archived));

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onImportMarkdown(text);
    e.target.value = '';
    setDropdownOpen(false);
  };

  return (
    <header className="safe-top relative z-30 shrink-0 border-b border-[#e3e1dd] bg-[#f5f4f2] px-3.5 pb-2">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
        {/* Trip Selector Dropdown */}
        <div className="relative min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setDropdownOpen((v) => !v)}
            className="flex max-w-full items-center gap-1.5 rounded-lg py-0.5 text-left transition-opacity active:opacity-70"
            aria-expanded={dropdownOpen}
            aria-label="切換旅程"
          >
            <div className="min-w-0">
              <div className="mb-1 flex items-center gap-1.5">
                <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#8a2233]">
                  {activeTrip?.datesLabel || 'TRAVEL NOTEBOOK'}
                </span>
                {syncStatus === 'offline' && (
                  <span className="font-mono-tech text-[10px] text-[#6b6a72]">· 離線</span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <h1 className="font-serif-display truncate text-lg font-medium leading-tight text-[#17161a]">
                  {activeTrip ? activeTrip.title : '尚無旅程'}
                </h1>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#6b6a72]" />
              </div>
            </div>
          </button>

          {dropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setDropdownOpen(false)}
              />
              <div className="shadow-embedded absolute left-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl bg-white p-2">
                <div className="px-2.5 py-1 text-xs text-[#6b6a72]">
                  旅程列表 ({activeTrips.length})
                </div>
                <div className="max-h-60 space-y-0.5 overflow-y-auto">
                  {activeTrips.map((t) => {
                    const isActive = t.id === activeTrip?.id;
                    return (
                      <div
                        key={t.id}
                        className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors ${
                          isActive ? 'bg-[#f5f4f2]' : 'hover:bg-[#f9f8f6]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectTrip(t.id);
                            setDropdownOpen(false);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div
                            className={`text-sm leading-snug ${
                              isActive ? 'font-medium text-[#17161a]' : 'text-[#17161a]'
                            }`}
                          >
                            {t.title}
                          </div>
                          {t.datesLabel && (
                            <div className="font-mono-tech mt-0.5 text-xs text-[#6b6a72]">
                              {t.datesLabel}
                            </div>
                          )}
                        </button>
                        {isActive && (
                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              title="分享行程"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDropdownOpen(false);
                                setCopiedShareUrl(false);
                                setShowShareModal(true);
                              }}
                              className={`rounded-md p-1.5 hover:bg-black/5 ${
                                t.shareToken ? 'text-[#8a2233]' : 'text-[#6b6a72] hover:text-[#17161a]'
                              }`}
                            >
                              <Share2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="修改名稱／日期"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDropdownOpen(false);
                                setNewTitle(t.title);
                                setNewDates(t.datesLabel);
                                setShowEditMeta(true);
                              }}
                              className="rounded-md p-1.5 text-[#6b6a72] hover:bg-black/5 hover:text-[#17161a]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="封存旅程"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDropdownOpen(false);
                                onArchiveTrip(t.id, true);
                              }}
                              className="rounded-md p-1.5 text-[#6b6a72] hover:bg-black/5 hover:text-[#17161a]"
                            >
                              <Archive className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="刪除此旅程"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDropdownOpen(false);
                                setConfirmState({
                                  title: `刪除「${t.title}」？`,
                                  description: '刪除後將無法復原，若想保留紀錄可改用封存。',
                                  confirmLabel: '刪除',
                                  onConfirm: () => {
                                    onDeleteTrip(t.id);
                                    setConfirmState(null);
                                  },
                                });
                              }}
                              className="rounded-md p-1.5 text-[#6b6a72] hover:bg-[#fcebf1] hover:text-[#8a2233]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    setNewTitle('');
                    setNewDates('');
                    setShowNewModal(true);
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-[#8a2233] hover:bg-[#f9f8f6]"
                >
                  <Plus className="h-4 w-4" />
                  新增旅程
                </button>

                {/* Archived Trips Collapsible */}
                {archivedTrips.length > 0 && (
                  <div className="mt-1 border-t border-[#e3e1dd] pt-1">
                    <button
                      type="button"
                      onClick={() => setShowArchived((v) => !v)}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-[#6b6a72] hover:bg-[#f9f8f6] hover:text-[#17161a]"
                    >
                      {showArchived ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                      已封存 ({archivedTrips.length})
                    </button>
                    {showArchived && (
                      <div className="mt-0.5 max-h-36 space-y-0.5 overflow-y-auto">
                        {archivedTrips.map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[#f9f8f6]"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onSelectTrip(t.id);
                                setDropdownOpen(false);
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="truncate text-sm text-[#6b6a72]">{t.title}</div>
                            </button>
                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                title="取消封存"
                                onClick={() => onArchiveTrip(t.id, false)}
                                className="rounded p-1 text-[#6b6a72] hover:bg-black/5 hover:text-[#17161a]"
                              >
                                <ArchiveRestore className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="永久刪除"
                                onClick={() => {
                                  setDropdownOpen(false);
                                  setConfirmState({
                                    title: `永久刪除「${t.title}」？`,
                                    confirmLabel: '刪除',
                                    onConfirm: () => {
                                      onDeleteTrip(t.id);
                                      setConfirmState(null);
                                    },
                                  });
                                }}
                                className="rounded p-1 text-[#6b6a72] hover:bg-[#fcebf1] hover:text-[#8a2233]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Version History */}
                {activeTrip && onOpenHistory && (
                  <div className="mt-1 border-t border-[#e3e1dd] pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        onOpenHistory();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-[#6b6a72] hover:bg-[#f9f8f6] hover:text-[#17161a]"
                    >
                      <History className="h-4 w-4" />
                      版本記錄
                    </button>
                  </div>
                )}

                {/* Low-key infrequent utilities collapsed by default */}
                <div className="mt-1 border-t border-[#e3e1dd] pt-1">
                  <button
                    type="button"
                    onClick={() => setShowTools((v) => !v)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-[#6b6a72] hover:bg-[#f9f8f6] hover:text-[#17161a]"
                  >
                    <span>匯入與備份工具</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${showTools ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {showTools && (
                    <div className="mt-0.5 space-y-0.5 pl-1">
                      <button
                        type="button"
                        onClick={() => {
                          setDropdownOpen(false);
                          onResetSeeds();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-[#6b6a72] hover:bg-[#f9f8f6] hover:text-[#17161a]"
                      >
                        <RotateCcw className="h-4 w-4" />
                        載入範例旅程
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDropdownOpen(false);
                          setImportText('');
                          setShowImportModal(true);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-[#6b6a72] hover:bg-[#f9f8f6] hover:text-[#17161a]"
                      >
                        <FileUp className="h-4 w-4" />
                        匯入備忘錄 (.md)
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard?.writeText(AI_IMPORT_PROMPT).catch(() => {});
                          setCopiedPrompt(true);
                          window.setTimeout(() => setCopiedPrompt(false), 2000);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-[#6b6a72] hover:bg-[#f9f8f6] hover:text-[#17161a]"
                      >
                        {copiedPrompt ? (
                          <Check className="h-4 w-4 text-[#8a2233]" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                        <span className={copiedPrompt ? 'font-medium text-[#8a2233]' : ''}>
                          {copiedPrompt ? '已複製 AI 匯入 Prompt' : '複製 AI 匯入 Prompt'}
                        </span>
                      </button>
                      <div className="my-1 border-t border-[#e3e1dd]/70" />
                      <button
                        type="button"
                        onClick={() => {
                          const payload = JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), trips }, null, 2);
                          const blob = new Blob([payload], { type: 'application/json' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `trippocket-backup-${new Date().toISOString().slice(0, 10)}.json`;
                          a.click();
                          URL.revokeObjectURL(url);
                          setDropdownOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-[#6b6a72] hover:bg-[#f9f8f6] hover:text-[#17161a]"
                      >
                        <Download className="h-4 w-4" />
                        匯出備份 (.json)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = '.json,application/json';
                          input.onchange = async () => {
                            const file = input.files?.[0];
                            if (!file) return;
                            try {
                              const text = await file.text();
                              const parsed = JSON.parse(text) as Trip[] | { trips?: Trip[] };
                              const list = Array.isArray(parsed) ? parsed : parsed.trips;
                              if (Array.isArray(list) && list.length > 0) {
                                onRestoreBackup(list);
                              }
                            } catch {
                              // ignore invalid json
                            }
                            setDropdownOpen(false);
                          };
                          input.click();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-[#6b6a72] hover:bg-[#f9f8f6] hover:text-[#17161a]"
                      >
                        <Upload className="h-4 w-4" />
                        還原備份 (.json)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!editMode && onToggleShowComments && (
            <button
              type="button"
              title={showComments ? '隱藏頁面上的留言標記' : '顯示頁面上的留言標記'}
              onClick={onToggleShowComments}
              className={`relative flex h-8 w-8 items-center justify-center rounded-lg transition-all ${
                showComments
                  ? 'shadow-embedded bg-white text-[#8a2233]'
                  : 'shadow-embedded bg-white text-[#6b6a72]/55'
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              <span className="absolute bottom-0.5 right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white">
                {showComments ? (
                  <Eye className="h-2.5 w-2.5" />
                ) : (
                  <EyeOff className="h-2.5 w-2.5" />
                )}
              </span>
            </button>
          )}

          {/* Browse / Edit Mode Toggle */}
          <button
            type="button"
            onClick={onToggleEditMode}
            className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-all ${
              editMode
                ? 'bg-[#8a2233] text-white'
                : 'shadow-embedded bg-white text-[#17161a]'
            }`}
          >
            {editMode ? (
              <>
                <Pencil className="h-3.5 w-3.5" />
                完成編輯
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5 text-[#6b6a72]" />
                編輯
              </>
            )}
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".md,.txt,text/markdown,text/plain"
        className="hidden"
        onChange={(e) => {
          handleFileChange(e);
          setShowImportModal(false);
        }}
      />

      {/* Paste or Upload Markdown Modal */}
      {showImportModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 sm:items-center sm:p-4"
          style={importModalVp.overlayStyle}
          onClick={() => setShowImportModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onFocusCapture={importModalVp.onFocusCapture}
            className={`shadow-embedded flex max-h-[88dvh] w-full max-w-md flex-col overflow-y-auto overscroll-contain rounded-t-2xl bg-white p-5 sm:rounded-2xl ${
              importModalVp.keyboardOpen ? '' : 'safe-bottom'
            }`}
            style={importModalVp.sheetStyle}
          >
            <h2 className="font-serif-display text-base font-medium text-[#17161a]">
              匯入備忘錄
            </h2>
            <p className="mt-1 text-xs text-[#6b6a72]">
              直接貼上 AI 或備忘錄產出的 Markdown 內容，或從裝置選擇 `.md` 檔案。
            </p>
            <textarea
              rows={8}
              name="tp_import_md"
              autoComplete="none"
              data-form-type="other"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="# 《旅程名稱｜3/7～3/11》&#10;# [ 行程 ]&#10;## 📌 3/7 (六) 台北 → 東京&#10;✈ 0850-1255 BR198 TPE → NRT"
              className="font-mono-tech mt-3 w-full resize-none rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] p-3 text-xs leading-relaxed text-[#17161a] focus:border-[#8a2233] focus:outline-none"
            />
            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-lg border border-[#e3e1dd] px-3 py-1.5 text-xs text-[#6b6a72] hover:bg-[#f9f8f6] hover:text-[#17161a]"
              >
                <FileUp className="h-3.5 w-3.5" />
                選擇 .md 檔案
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="rounded-lg px-3 py-1.5 text-xs text-[#6b6a72] hover:bg-[#f5f4f2]"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={!importText.trim()}
                  onClick={() => {
                    onImportMarkdown(importText);
                    setImportText('');
                    setShowImportModal(false);
                  }}
                  className="rounded-lg bg-[#8a2233] px-4 py-1.5 text-xs font-medium text-white disabled:opacity-40"
                >
                  匯入
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Trip Modal */}
      {(showNewModal || showEditMeta) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          style={tripMetaVp.overlayStyle}
          onClick={() => {
            setShowNewModal(false);
            setShowEditMeta(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onFocusCapture={tripMetaVp.onFocusCapture}
            className="shadow-embedded flex max-h-[85dvh] w-full max-w-sm flex-col overflow-y-auto overscroll-contain rounded-xl bg-white p-5"
            style={tripMetaVp.sheetStyle}
          >
            <h2 className="font-serif-display text-lg font-medium text-[#17161a]">
              {showNewModal ? '新增旅程' : '修改旅程資訊'}
            </h2>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs text-[#6b6a72]">旅{'\u200C'}程{'\u200C'}標{'\u200C'}題</label>
                <input
                  type="text"
                  name="tp_trip_lbl"
                  autoComplete="none"
                  data-form-type="other"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="例如：東京自由行"
                  className="w-full rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-3 py-2 text-sm text-[#17161a] focus:border-[#8a2233] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#6b6a72]">日{'\u200C'}期{'\u200C'}範{'\u200C'}圍</label>
                <input
                  type="text"
                  name="tp_trip_rng"
                  autoComplete="none"
                  data-form-type="other"
                  value={newDates}
                  onChange={(e) => setNewDates(e.target.value)}
                  placeholder="例如：3/7–3/12"
                  className="font-mono-tech w-full rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-3 py-2 text-sm text-[#17161a] focus:border-[#8a2233] focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowNewModal(false);
                  setShowEditMeta(false);
                }}
                className="rounded-lg px-3 py-1.5 text-sm text-[#6b6a72] hover:bg-[#f5f4f2]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!newTitle.trim()) return;
                  if (showNewModal) {
                    onCreateTrip(newTitle.trim(), newDates.trim());
                  } else {
                    onUpdateTripMeta(newTitle.trim(), newDates.trim());
                  }
                  setShowNewModal(false);
                  setShowEditMeta(false);
                }}
                className="rounded-lg bg-[#8a2233] px-4 py-1.5 text-sm font-medium text-white"
              >
                儲存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {showShareModal && activeTrip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          onClick={() => setShowShareModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="shadow-embedded w-full max-w-sm rounded-xl bg-white p-5"
          >
            <h2 className="font-serif-display text-lg font-medium text-[#17161a]">
              分享行程（唯讀）
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#6b6a72]">
              朋友打開連結只能瀏覽，無法編輯；在「管理分頁」設為隱藏的分頁不會出現在分享頁中。
            </p>

            {onPreviewShare && (
              <button
                type="button"
                onClick={() => {
                  setShowShareModal(false);
                  onPreviewShare();
                }}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] py-2 text-xs font-medium text-[#17161a] hover:bg-[#f5f4f2]"
              >
                <Eye className="h-3.5 w-3.5 text-[#8a2233]" />
                預覽分享畫面（唯讀視角）
              </button>
            )}

            {activeTrip.shareToken ? (
              <div className="mt-4 space-y-3">
                <div className="rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-3 py-2 text-xs text-[#17161a] break-all">
                  {getShareUrl(activeTrip.shareToken)}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateShareToken(activeTrip.id, undefined)}
                    className="rounded-lg px-2.5 py-1.5 text-xs text-[#8a2233] hover:bg-[#fcebf1]"
                  >
                    關閉分享
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const nextToken = Math.random().toString(36).slice(2, 10);
                        onUpdateShareToken(activeTrip.id, nextToken);
                        setCopiedShareUrl(false);
                      }}
                      className="rounded-lg px-2.5 py-1.5 text-xs text-[#6b6a72] hover:bg-[#f5f4f2]"
                    >
                      重設連結
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const url = getShareUrl(activeTrip.shareToken!);
                        await navigator.clipboard?.writeText(url).catch(() => {});
                        setCopiedShareUrl(true);
                      }}
                      className="rounded-lg bg-[#8a2233] px-3.5 py-1.5 text-xs font-medium text-white"
                    >
                      {copiedShareUrl ? '已複製' : '複製連結'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowShareModal(false)}
                  className="rounded-lg px-3 py-1.5 text-xs text-[#6b6a72] hover:bg-[#f5f4f2]"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const token = Math.random().toString(36).slice(2, 10);
                    onUpdateShareToken(activeTrip.id, token);
                  }}
                  className="rounded-lg bg-[#8a2233] px-4 py-1.5 text-xs font-medium text-white"
                >
                  產生唯讀分享連結
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel || '確定'}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </header>
  );
};

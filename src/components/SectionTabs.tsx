import React, { useRef, useState } from 'react';
import { Check, Eye, EyeOff, GripVertical, MessageSquare, Plus, SlidersHorizontal, Trash2, X } from 'lucide-react';
import type { Section, SectionType } from '../types/travel';
import type { PageCopySource } from './PageEditorView';
import { useVisualViewportModal } from '../hooks/useVisualViewportModal';
import { ConfirmDialog } from './ConfirmDialog';

interface SectionTabsProps {
  sections: Section[];
  activeKey: string;
  editMode: boolean;
  copySources?: PageCopySource[];
  showCommentsTab?: boolean;
  commentsCount?: number;
  onSelect: (key: string) => void;
  onAddSection: (title: string, type: SectionType, initialContent?: string) => void;
  onRenameSection: (key: string, title: string) => void;
  onDeleteSection: (key: string) => void;
  onReorderSections: (nextSections: Section[]) => void;
  onToggleShareVisibility?: (key: string) => void;
}

export const SectionTabs: React.FC<SectionTabsProps> = ({
  sections,
  activeKey,
  editMode,
  copySources = [],
  showCommentsTab = false,
  commentsCount = 0,
  onSelect,
  onAddSection,
  onRenameSection,
  onDeleteSection,
  onReorderSections,
  onToggleShareVisibility,
}) => {
  const [manageOpen, setManageOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [copySourceId, setCopySourceId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Section | null>(null);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const dragRef = useRef<{ idx: number; startY: number } | null>(null);
  const manageVp = useVisualViewportModal(manageOpen);

  return (
    <div className="shrink-0 border-b border-[#e3e1dd] bg-[#f5f4f2]">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-3.5">
        <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
          {sections.map((sec) => {
            const active = sec.key === activeKey;
            return (
              <button
                key={sec.key}
                type="button"
                onClick={() => onSelect(sec.key)}
                className={`relative flex shrink-0 items-center gap-1 px-2.5 py-2 text-[13px] transition-colors ${
                  active ? 'font-medium text-[#17161a]' : 'text-[#6b6a72] hover:text-[#17161a]'
                }`}
              >
                {sec.title}
                {editMode && sec.hiddenOnShare && (
                  <EyeOff className="h-3 w-3 text-[#6b6a72]" />
                )}
                {active && (
                  <span className="absolute bottom-0 left-2.5 right-2.5 h-[2px] rounded-full bg-[#8a2233]" />
                )}
              </button>
            );
          })}
          {showCommentsTab && !editMode && (
            <button
              type="button"
              onClick={() => onSelect('__comments__')}
              className={`relative flex shrink-0 items-center gap-1 px-2.5 py-2 text-[13px] transition-colors ${
                activeKey === '__comments__'
                  ? 'font-medium text-[#8a2233]'
                  : 'text-[#6b6a72] hover:text-[#17161a]'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>留言{commentsCount > 0 ? ` (${commentsCount})` : ''}</span>
              {activeKey === '__comments__' && (
                <span className="absolute bottom-0 left-2.5 right-2.5 h-[2px] rounded-full bg-[#8a2233]" />
              )}
            </button>
          )}
        </div>

        {editMode && (
          <button
            type="button"
            title="管理分頁"
            aria-label="管理分頁"
            onClick={() => {
              setNewTitle('');
              setManageOpen(true);
            }}
            className="flex shrink-0 items-center justify-center rounded-lg p-1.5 text-[#8a2233] hover:bg-white"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Quiet-Luxury Tab Management Modal */}
      {manageOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          style={manageVp.overlayStyle}
          onClick={() => setManageOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onFocusCapture={manageVp.onFocusCapture}
            className="shadow-embedded flex max-h-[85dvh] w-full max-w-sm flex-col overflow-y-auto overscroll-contain rounded-xl bg-white p-5"
            style={manageVp.sheetStyle}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif-display text-lg font-medium text-[#17161a]">管理分頁</h3>
              <button
                type="button"
                onClick={() => setManageOpen(false)}
                className="rounded-lg p-1 text-[#6b6a72] hover:bg-[#f5f4f2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 space-y-2">
              {sections.map((sec, idx) => {
                const isCurrent = sec.key === activeKey;
                const isItinerary = sec.type === 'itinerary';
                const isDragging = draggingKey === sec.key;

                return (
                  <div
                    key={sec.key}
                    className={`flex items-center gap-1.5 rounded-lg transition-shadow ${
                      isDragging ? 'bg-[#f5f4f2] ring-1 ring-[#8a2233]/40' : ''
                    }`}
                  >
                    {isItinerary ? (
                      <div className="w-5 shrink-0" />
                    ) : (
                      <button
                        type="button"
                        title="拖曳調整順序"
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          dragRef.current = { idx, startY: e.clientY };
                          setDraggingKey(sec.key);
                        }}
                        onPointerMove={(e) => {
                          const state = dragRef.current;
                          if (!state) return;
                          const dy = e.clientY - state.startY;
                          const step = dy > 36 ? 1 : dy < -36 ? -1 : 0;
                          if (step === 0) return;
                          const targetIdx = state.idx + step;
                          if (targetIdx < 1 || targetIdx >= sections.length) return;
                          const next = [...sections];
                          [next[state.idx], next[targetIdx]] = [next[targetIdx], next[state.idx]];
                          dragRef.current = { idx: targetIdx, startY: state.startY + step * 42 };
                          onReorderSections(next.map((s, i) => ({ ...s, sortOrder: i })));
                        }}
                        onPointerUp={() => {
                          dragRef.current = null;
                          setDraggingKey(null);
                        }}
                        onPointerCancel={() => {
                          dragRef.current = null;
                          setDraggingKey(null);
                        }}
                        className="flex h-8 w-5 shrink-0 touch-none cursor-grab items-center justify-center text-[#6b6a72]/60 hover:text-[#17161a] active:cursor-grabbing"
                      >
                        <GripVertical className="h-4 w-4" />
                      </button>
                    )}
                    <div className="relative flex-1">
                      <input
                        type="text"
                        name={`tp_sec_${sec.key}`}
                        autoComplete="none"
                        data-form-type="other"
                        value={sec.title}
                        disabled={isItinerary}
                        onChange={(e) => onRenameSection(sec.key, e.target.value)}
                        className={`w-full rounded-lg border px-2.5 py-1.5 text-sm focus:border-[#8a2233] focus:outline-none ${
                          isItinerary
                            ? 'border-[#e3e1dd] bg-[#f5f4f2] text-[#6b6a72]'
                            : isCurrent
                              ? 'border-[#8a2233]/40 bg-[#f5f4f2] pr-12 font-medium text-[#17161a]'
                              : 'border-[#e3e1dd] bg-[#f9f8f6] text-[#17161a]'
                        }`}
                      />
                      {isCurrent && !isItinerary && (
                        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-[#8a2233]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#8a2233]">
                          目前
                        </span>
                      )}
                    </div>
                    {isItinerary ? (
                      <div className="flex w-[52px] shrink-0 items-center justify-start">
                        {onToggleShareVisibility && (
                          <button
                            type="button"
                            title={sec.hiddenOnShare ? '分享時隱藏（點擊公開）' : '分享時顯示（點擊隱藏）'}
                            onClick={() => onToggleShareVisibility(sec.key)}
                            className={`rounded p-1 ${
                              sec.hiddenOnShare
                                ? 'text-[#8a2233] hover:bg-[#fcebf1]'
                                : 'text-[#6b6a72] hover:bg-[#f5f4f2]'
                            }`}
                          >
                            {sec.hiddenOnShare ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="flex w-[52px] shrink-0 items-center gap-0.5">
                        {onToggleShareVisibility && (
                          <button
                            type="button"
                            title={sec.hiddenOnShare ? '分享時隱藏（點擊公開）' : '分享時顯示（點擊隱藏）'}
                            onClick={() => onToggleShareVisibility(sec.key)}
                            className={`rounded p-1 ${
                              sec.hiddenOnShare
                                ? 'text-[#8a2233] hover:bg-[#fcebf1]'
                                : 'text-[#6b6a72] hover:bg-[#f5f4f2]'
                            }`}
                          >
                            {sec.hiddenOnShare ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          title={`刪除 ${sec.title}`}
                          onClick={() => setDeleteTarget(sec)}
                          className="rounded p-1 text-[#8a2233] hover:bg-[#fcebf1]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="my-4 border-t border-[#e3e1dd]" />

            <div className="space-y-2.5">
              <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#6b6a72]">
                新增分頁
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  name="tp_sec_new"
                  autoComplete="none"
                  data-form-type="other"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="例如：行李、購物、注意、想去"
                  className="h-9 flex-1 rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-2.5 text-sm focus:border-[#8a2233] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newTitle.trim()) return;
                    onAddSection(newTitle.trim(), 'notes');
                    setNewTitle('');
                    setManageOpen(false);
                  }}
                  disabled={!newTitle.trim()}
                  className="flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[#8a2233] px-3 text-xs font-medium text-white disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  新增
                </button>
              </div>
              {copySources.length > 0 && (
                <select
                  value={copySourceId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setCopySourceId(id);
                    const src = copySources.find((s) => s.id === id);
                    if (src) {
                      const tabName = src.label.split(' · ').slice(1).join(' · ') || '複製分頁';
                      onAddSection(tabName, 'notes', src.content);
                      setCopySourceId('');
                      setManageOpen(false);
                    }
                  }}
                  className="h-9 w-full rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-2.5 text-sm text-[#17161a] focus:border-[#8a2233] focus:outline-none"
                >
                  <option value="">或直接複製其他旅程的分頁...</option>
                  {copySources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setManageOpen(false)}
                className="flex items-center gap-1 rounded-lg bg-[#17161a] px-4 py-1.5 text-xs font-medium text-white"
              >
                <Check className="h-3.5 w-3.5" />
                完成
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`刪除「${deleteTarget?.title || ''}」分頁？`}
        description="刪除後此分頁內容將一併移除。"
        confirmLabel="刪除"
        onConfirm={() => {
          if (deleteTarget) onDeleteSection(deleteTarget.key);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

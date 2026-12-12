import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, ExternalLink, MapPin, MessageSquarePlus, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { Day, Entry, TripComment } from '../types/travel';
import { formatTimeRange, getDomainLabel, sortEntriesByTime } from '../utils/timeSort';
import { CATEGORY_META, getEntryIcon, renderFormattedText, SELECTABLE_KINDS } from '../utils/uiTokens';
import { ConfirmDialog } from './ConfirmDialog';
import { CommentThreadModal } from './CommentThreadModal';
import { NoteMiniEditor } from './NoteMiniEditor';
import { TimeField } from './TimeField';

interface ItineraryViewProps {
  days: Day[];
  editMode: boolean;
  comments?: TripComment[];
  showComments?: boolean;
  commentMode?: boolean;
  canComment?: boolean;
  canDeleteComments?: boolean;
  jumpTarget?: { dayId: string; entryId?: string; nonce: number } | null;
  onUpdateDays: (days: Day[]) => void;
  onFetchOgThumb: (dayId: string, entryId: string, url: string) => void;
  onAddComment?: (targetType: 'day' | 'entry', targetId: string, author: string, text: string) => void;
  onDeleteComment?: (commentId: string) => void;
  onSwipePrevTab?: () => void;
  onSwipeNextTab?: () => void;
}

function uid(): string {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export const ItineraryView: React.FC<ItineraryViewProps> = ({
  days,
  editMode,
  comments = [],
  showComments = true,
  commentMode = false,
  canComment = false,
  canDeleteComments = false,
  jumpTarget = null,
  onUpdateDays,
  onFetchOgThumb,
  onAddComment,
  onDeleteComment,
  onSwipePrevTab,
  onSwipeNextTab,
}) => {
  const [activeDayIndex, setActiveDayIndex] = useState(0);
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);
  const [dayModal, setDayModal] = useState<{ mode: 'add' | 'edit'; label: string; title: string } | null>(null);
  const [confirmDeleteDay, setConfirmDeleteDay] = useState(false);
  const [commentModal, setCommentModal] = useState<{
    targetType: 'day' | 'entry';
    targetId: string;
    targetLabel: string;
  } | null>(null);
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const entryRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const baseViewportHeightRef = useRef<number>(0);
  const [vvBox, setVvBox] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    if (!expandedEntryId || typeof window === 'undefined' || !window.visualViewport) {
      setVvBox(null);
      return;
    }
    const vv = window.visualViewport;
    baseViewportHeightRef.current = Math.max(
      baseViewportHeightRef.current,
      window.innerHeight,
      vv.height,
    );
    const update = () => {
      baseViewportHeightRef.current = Math.max(
        baseViewportHeightRef.current,
        window.innerHeight,
        vv.height,
      );
      const keyboardOpen = vv.height < baseViewportHeightRef.current - 100;
      setVvBox(
        keyboardOpen
          ? { top: Math.round(vv.offsetTop), height: Math.round(vv.height) }
          : null,
      );
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [expandedEntryId]);

  const safeIndex = Math.min(activeDayIndex, Math.max(0, days.length - 1));
  const activeDay = days[safeIndex] || null;

  useEffect(() => {
    setActiveDayIndex(0);
    setExpandedEntryId(null);
  }, [days.length === 0]);

  useEffect(() => {
    if (!jumpTarget) return;
    const idx = days.findIndex((d) => d.id === jumpTarget.dayId);
    if (idx !== -1) {
      setActiveDayIndex(idx);
      if (jumpTarget.entryId) {
        const eid = jumpTarget.entryId;
        requestAnimationFrame(() => {
          setTimeout(() => {
            entryRefs.current[eid]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 80);
        });
      }
    }
  }, [jumpTarget?.nonce]);

  useEffect(() => {
    const el = chipRefs.current[safeIndex];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [safeIndex]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    // Trigger only when horizontal swipe clearly dominates vertical scroll
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) {
        if (safeIndex < days.length - 1) {
          setActiveDayIndex(safeIndex + 1);
          setExpandedEntryId(null);
        } else if (!editMode) {
          onSwipeNextTab?.();
        }
      } else if (dx > 0) {
        if (safeIndex > 0) {
          setActiveDayIndex(safeIndex - 1);
          setExpandedEntryId(null);
        } else if (!editMode) {
          onSwipePrevTab?.();
        }
      }
    }
  };

  const updateDayEntry = (dayId: string, entryId: string, patch: Partial<Entry>) => {
    onUpdateDays(
      days.map((d) =>
        d.id !== dayId
          ? d
          : {
              ...d,
              entries: d.entries.map((e) => (e.id === entryId ? { ...e, ...patch } : e)),
            },
      ),
    );
  };

  const deleteDayEntry = (dayId: string, entryId: string) => {
    onUpdateDays(
      days.map((d) =>
        d.id !== dayId ? d : { ...d, entries: d.entries.filter((e) => e.id !== entryId) },
      ),
    );
    setExpandedEntryId(null);
  };

  const addEntry = (dayId: string) => {
    const newEntry: Entry = {
      id: uid(),
      startTime: '',
      endTime: '',
      kind: 'activity',
      text: '新行程項目',
      noteText: '',
      placeName: '',
      placeUrl: '',
      placeThumb: null,
      highlight: 'none',
      sortOrder: activeDay ? activeDay.entries.length : 0,
    };
    onUpdateDays(
      days.map((d) => (d.id === dayId ? { ...d, entries: [...d.entries, newEntry] } : d)),
    );
    setExpandedEntryId(newEntry.id);
  };

  const saveDayModal = () => {
    if (!dayModal || !dayModal.label.trim()) return;
    if (dayModal.mode === 'add') {
      const newDay: Day = {
        id: uid(),
        label: dayModal.label.trim(),
        title: dayModal.title.trim(),
        sortOrder: days.length,
        entries: [],
      };
      onUpdateDays([...days, newDay]);
      setActiveDayIndex(days.length);
    } else if (activeDay) {
      onUpdateDays(
        days.map((d) =>
          d.id === activeDay.id
            ? { ...d, label: dayModal.label.trim(), title: dayModal.title.trim() }
            : d,
        ),
      );
    }
    setDayModal(null);
  };

  const sortedEntries = activeDay ? sortEntriesByTime(activeDay.entries) : [];

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Frozen Date Chips Bar */}
      <div className="no-scrollbar mx-auto flex w-full max-w-2xl shrink-0 items-center gap-1.5 overflow-x-auto px-3.5 py-2">
        {days.map((d, idx) => {
          const active = idx === safeIndex;
          return (
            <button
              key={d.id}
              ref={(el) => {
                chipRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => {
                setActiveDayIndex(idx);
                setExpandedEntryId(null);
              }}
              className={`font-mono-tech shrink-0 rounded-full px-2.5 py-1 text-[11px] transition-all ${
                active
                  ? 'bg-[#8a2233] font-bold text-white'
                  : 'shadow-embedded bg-white text-[#17161a]'
              }`}
            >
              {d.label}
            </button>
          );
        })}

        {editMode && (
          <button
            type="button"
            onClick={() =>
              setDayModal({ mode: 'add', label: `Day ${days.length + 1}`, title: '' })
            }
            className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-[#8a2233] hover:bg-white"
          >
            <Plus className="h-3 w-3" />
            新增一天
          </button>
        )}
      </div>

      {/* Active Day Header (Frozen) + Scrollable Timeline Entries */}
      {activeDay ? (
        <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col overflow-hidden px-3.5">
          <div className="mb-2 mt-0.5 flex shrink-0 items-center justify-between gap-2 border-b border-[#e3e1dd]/60 pb-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <h2 className="font-serif-display truncate text-[17px] font-semibold text-[#17161a]">
                {activeDay.title || activeDay.label}
              </h2>
              {editMode && (
                <button
                  type="button"
                  title="編輯當天標題"
                  onClick={() =>
                    setDayModal({
                      mode: 'edit',
                      label: activeDay.label,
                      title: activeDay.title,
                    })
                  }
                  className="shrink-0 rounded p-1 text-[#6b6a72] hover:bg-black/5"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {(() => {
                const dayCount = comments.filter(
                  (c) => c.targetType === 'day' && c.targetId === activeDay.id,
                ).length;
                if (!showComments || (!commentMode && dayCount === 0)) return null;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      setCommentModal({
                        targetType: 'day',
                        targetId: activeDay.id,
                        targetLabel: activeDay.title || activeDay.label,
                      });
                    }}
                    className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                      commentMode
                        ? dayCount > 0
                          ? 'bg-[#8a2233] text-white'
                          : 'border border-[#8a2233]/40 bg-[#8a2233]/10 text-[#8a2233]'
                        : 'border border-[#e3e1dd] bg-[#f9f8f6] text-[#6b6a72] hover:text-[#8a2233]'
                    }`}
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    <span>{dayCount > 0 ? dayCount : '留言'}</span>
                  </button>
                );
              })()}
              {editMode && days.length > 1 && (
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    title="往前一天移動"
                    disabled={safeIndex === 0}
                    onClick={() => {
                      if (safeIndex <= 0) return;
                      const next = [...days];
                      [next[safeIndex - 1], next[safeIndex]] = [next[safeIndex], next[safeIndex - 1]];
                      onUpdateDays(next.map((d, i) => ({ ...d, sortOrder: i })));
                      setActiveDayIndex(safeIndex - 1);
                    }}
                    className="rounded p-1 text-[#6b6a72] hover:bg-black/5 disabled:opacity-30"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="往後一天移動"
                    disabled={safeIndex >= days.length - 1}
                    onClick={() => {
                      if (safeIndex >= days.length - 1) return;
                      const next = [...days];
                      [next[safeIndex], next[safeIndex + 1]] = [next[safeIndex + 1], next[safeIndex]];
                      onUpdateDays(next.map((d, i) => ({ ...d, sortOrder: i })));
                      setActiveDayIndex(safeIndex + 1);
                    }}
                    className="rounded p-1 text-[#6b6a72] hover:bg-black/5 disabled:opacity-30"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="刪除此天"
                    aria-label="刪除此天"
                    onClick={() => setConfirmDeleteDay(true)}
                    className="rounded p-1 text-[#8a2233] hover:bg-[#8a2233]/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Scrollable Timeline Entries */}
          <div className="safe-bottom flex-1 space-y-1 overflow-y-auto pb-20 pt-1">
            {/* Day-level Friend Comments */}
            {sortedEntries.map((entry) => {
              const cat = CATEGORY_META[entry.kind] || CATEGORY_META.activity;
              const CatIcon = getEntryIcon(entry.kind, entry.icon);
              const timeStr = formatTimeRange(entry.startTime, entry.endTime);
              const domain = entry.placeUrl ? getDomainLabel(entry.placeUrl) : '';

              return (
                <div
                  key={entry.id}
                  ref={(el) => {
                    entryRefs.current[entry.id] = el;
                  }}
                >
                  {/* Entry Row (Clean iOS-style row, subtle right chevron in Edit mode) */}
                  <div
                    onClick={() => {
                      if (editMode) {
                        setExpandedEntryId(entry.id);
                      }
                    }}
                    className={`rounded-lg px-1.5 py-1 transition-colors ${
                      editMode ? 'cursor-pointer active:bg-black/5' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 text-[13.5px] leading-relaxed text-[#17161a]">
                        {entry.kind !== 'none' ? (
                          <span
                            title={cat.label}
                            aria-label={cat.label}
                            className="mr-1.5 inline-flex h-[18px] w-[18px] -translate-y-[1px] items-center justify-center rounded align-middle"
                            style={{ backgroundColor: cat.bg, color: cat.text }}
                          >
                            <CatIcon className="h-3 w-3" />
                          </span>
                        ) : (
                          <span className="mr-1.5 inline-block h-[18px] w-[18px] align-middle" />
                        )}
                        {timeStr && (
                          <span className="font-mono-tech mr-1.5 align-baseline text-[13px] font-bold tracking-tight text-[#17161a]">
                            {timeStr}
                          </span>
                        )}
                        <span className="whitespace-pre-wrap align-baseline">
                          {renderFormattedText(entry.text)}
                        </span>
                      </div>
                      {editMode && (
                        <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-[#6b6a72]/45" />
                      )}
                      {!editMode && (() => {
                        const entryCount = comments.filter(
                          (c) => c.targetType === 'entry' && c.targetId === entry.id,
                        ).length;
                        if (!showComments || (!commentMode && entryCount === 0)) return null;
                        return (
                          <button
                            type="button"
                            title="查看或新增留言"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCommentModal({
                                targetType: 'entry',
                                targetId: entry.id,
                                targetLabel: entry.text,
                              });
                            }}
                            className={`mt-[1px] flex h-[20px] shrink-0 items-center gap-1 rounded-full px-1.5 text-[11px] font-medium leading-none transition-colors ${
                              commentMode
                                ? entryCount > 0
                                  ? 'bg-[#8a2233] text-white'
                                  : 'border border-[#8a2233]/40 bg-[#8a2233]/10 text-[#8a2233]'
                                : 'border border-[#e3e1dd] bg-[#f9f8f6] text-[#6b6a72] hover:text-[#8a2233]'
                            }`}
                          >
                            <MessageSquarePlus className="h-3 w-3" />
                            {entryCount > 0 && <span>{entryCount}</span>}
                          </button>
                        );
                      })()}
                    </div>

                    {/* Note Quote Block */}
                    {entry.noteText && (
                      <div className="mt-1.5 ml-6 rounded-r-md border-l-[3px] border-[#b4b0a8] bg-[#eae8e2] px-2.5 py-1.5 text-[13px] leading-relaxed text-[#424148]">
                        {entry.noteText.trim().startsWith('<') ? (
                          <div
                            className="tiptap-doc text-[13px] text-[#424148]"
                            dangerouslySetInnerHTML={{ __html: entry.noteText }}
                          />
                        ) : (
                          <div className="whitespace-pre-wrap">
                            {renderFormattedText(entry.noteText)}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Place Mini-Card */}
                    {(entry.placeName || entry.placeUrl) && (
                      <div className="mt-1.5 ml-6">
                        {entry.placeUrl ? (
                          <a
                            href={entry.placeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                              if (editMode) e.preventDefault();
                            }}
                            className="shadow-embedded flex items-center gap-2.5 rounded-lg bg-white p-1.5 transition-transform active:scale-[0.99]"
                          >
                            {entry.placeThumb &&
                            !entry.placeThumb.includes('maps_512dp.png') &&
                            !entry.placeThumb.includes('maps/about/images/icons/') ? (
                              /maps\.app\.goo\.gl|google\.com\/maps|goo\.gl\/maps/i.test(
                                entry.placeUrl,
                              ) || entry.placeThumb.includes('googleusercontent.com/grass-cs/') ? (
                                <div
                                  role="img"
                                  aria-label={entry.placeName || '地點預覽'}
                                  className="h-10 w-10 shrink-0 rounded-md bg-[#f5f4f2] bg-no-repeat"
                                  style={{
                                    backgroundImage: `url("${entry.placeThumb}")`,
                                    backgroundSize: '208% 208%',
                                    backgroundPosition: '0% 0%',
                                  }}
                                />
                              ) : (
                                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-[#f5f4f2]">
                                  <img
                                    src={entry.placeThumb}
                                    alt={entry.placeName || '地點預覽'}
                                    className="h-full w-full object-cover"
                                    loading="lazy"
                                  />
                                </div>
                              )
                            ) : (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#f5f4f2] text-[#6b6a72]">
                                <MapPin className="h-4 w-4" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[13px] font-medium text-[#17161a]">
                                {entry.placeName || domain || '開啟連結'}
                              </div>
                              {domain && (
                                <div className="font-mono-tech flex items-center gap-1 truncate text-[10px] text-[#6b6a72]">
                                  <span>{domain}</span>
                                  <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                                </div>
                              )}
                            </div>
                          </a>
                        ) : (
                          <div className="shadow-embedded flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#6b6a72]" />
                            <span className="text-[13px] font-medium text-[#17161a]">
                              {entry.placeName}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {sortedEntries.length === 0 && (
              <div className="rounded-xl border border-dashed border-[#e3e1dd] py-10 text-center text-sm text-[#6b6a72]">
                這天還沒有行程項目
              </div>
            )}

            {editMode && (
              <button
                type="button"
                title="新增行程"
                aria-label="新增行程"
                onClick={() => addEntry(activeDay.id)}
                className="mt-2 flex h-9 w-full items-center justify-center rounded-xl border border-dashed border-[#e3e1dd] text-[#8a2233] transition-colors hover:border-[#8a2233]/50 hover:bg-[#8a2233]/5"
              >
                <Plus className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-2xl px-4 py-12 text-center">
          <p className="text-sm text-[#6b6a72]">尚未建立任何天數</p>
          {editMode && (
            <button
              type="button"
              onClick={() => setDayModal({ mode: 'add', label: 'Day 1', title: '' })}
              className="mt-3 rounded-lg bg-[#8a2233] px-4 py-2 text-sm font-medium text-white"
            >
              新增第一天
            </button>
          )}
        </div>
      )}

      {/* Bottom Sheet Entry Editor (Mobile-friendly) */}
      {editMode && expandedEntryId && activeDay && (() => {
        const editingEntry = activeDay.entries.find((e) => e.id === expandedEntryId);
        if (!editingEntry) return null;
        const normalizedKind =
          editingEntry.kind === 'flight'
            ? 'transport'
            : editingEntry.kind === 'confirmed' || editingEntry.kind === 'wishlist'
              ? 'activity'
              : editingEntry.kind;

        return (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 sm:items-center sm:p-4"
            style={
              vvBox
                ? {
                    top: `${vvBox.top}px`,
                    height: `${vvBox.height}px`,
                    bottom: 'auto',
                    paddingBottom: '64px',
                  }
                : undefined
            }
            onClick={() => setExpandedEntryId(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              onFocusCapture={(e) => {
                const target = e.target as HTMLElement | null;
                if (!target) return;
                window.setTimeout(() => {
                  target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                }, 150);
              }}
              className="shadow-embedded flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-2xl bg-white sm:rounded-2xl"
              style={
                vvBox
                  ? {
                      maxHeight: `${Math.max(220, vvBox.height - 76)}px`,
                    }
                  : undefined
              }
            >
              <div className="flex shrink-0 items-center justify-between border-b border-[#e3e1dd] px-4 py-3">
                <h3 className="font-serif-display text-sm font-semibold text-[#17161a]">
                  編輯行程
                </h3>
                <button
                  type="button"
                  onClick={() => setExpandedEntryId(null)}
                  className="rounded-lg p-1 text-[#6b6a72] hover:bg-[#f5f4f2]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="no-scrollbar min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain p-4">
                <div className="grid grid-cols-2 gap-2.5">
                  <TimeField
                    label="開始時間"
                    value={editingEntry.startTime}
                    onChange={(next) =>
                      updateDayEntry(activeDay.id, editingEntry.id, { startTime: next })
                    }
                  />
                  <TimeField
                    label="結束時間（選填）"
                    value={editingEntry.endTime}
                    onChange={(next) =>
                      updateDayEntry(activeDay.id, editingEntry.id, { endTime: next })
                    }
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-[#6b6a72]">類型</label>
                  <div className="flex flex-wrap gap-1.5">
                    {SELECTABLE_KINDS.map((k) => {
                      const selected = normalizedKind === k.key;
                      return (
                        <button
                          key={k.key}
                          type="button"
                          onClick={() =>
                            updateDayEntry(activeDay.id, editingEntry.id, {
                              kind: k.key,
                              icon: undefined,
                            })
                          }
                          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                            selected ? 'ring-2 ring-[#17161a]/65' : 'opacity-45 hover:opacity-80'
                          }`}
                          style={{ backgroundColor: k.bg, color: k.text }}
                        >
                          {k.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-[#6b6a72]">內容</label>
                  <textarea
                    rows={2}
                    value={editingEntry.text}
                    onChange={(e) =>
                      updateDayEntry(activeDay.id, editingEntry.id, { text: e.target.value })
                    }
                    placeholder="短句描述行程"
                    className="w-full resize-none rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-3 py-2 text-sm leading-relaxed"
                  />
                </div>

                <NoteMiniEditor
                  entryId={editingEntry.id}
                  value={editingEntry.noteText}
                  onChange={(nextNote) =>
                    updateDayEntry(activeDay.id, editingEntry.id, { noteText: nextNote })
                  }
                />

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-[#6b6a72]">地點名稱（選填）</label>
                    <input
                      type="text"
                      value={editingEntry.placeName}
                      onChange={(e) =>
                        updateDayEntry(activeDay.id, editingEntry.id, {
                          placeName: e.target.value,
                        })
                      }
                      placeholder="例如：飛驒牛燒肉"
                      className="w-full rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#6b6a72]">連結（Maps 或網頁，選填）</label>
                    <input
                      type="url"
                      value={editingEntry.placeUrl}
                      onChange={(e) => {
                        const nextUrl = e.target.value;
                        updateDayEntry(activeDay.id, editingEntry.id, {
                          placeUrl: nextUrl,
                          placeThumb: null,
                        });
                      }}
                      onPaste={(e) => {
                        const pasted = e.clipboardData?.getData('text')?.trim();
                        if (pasted && /^https?:\/\//i.test(pasted)) {
                          window.setTimeout(
                            () => onFetchOgThumb(activeDay.id, editingEntry.id, pasted),
                            50,
                          );
                        }
                      }}
                      onBlur={(e) => {
                        const url = e.target.value.trim();
                        if (url && /^https?:\/\//i.test(url)) {
                          onFetchOgThumb(activeDay.id, editingEntry.id, url);
                        }
                      }}
                      placeholder="https://maps.app.goo.gl/..."
                      className="w-full rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div
                className={`flex shrink-0 items-center justify-between border-t border-[#e3e1dd] px-4 py-2.5 ${
                  vvBox ? '' : 'safe-bottom'
                }`}
              >
                <button
                  type="button"
                  onClick={() => deleteDayEntry(activeDay.id, editingEntry.id)}
                  className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#8a2233] hover:bg-[#fcebf1]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  刪除
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedEntryId(null)}
                  className="flex items-center gap-1 rounded-lg bg-[#17161a] px-4 py-1.5 text-xs font-medium text-white"
                >
                  <Check className="h-3.5 w-3.5" />
                  完成
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Quiet-Luxury Day Add/Edit Modal */}
      {dayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <div className="shadow-embedded w-full max-w-xs rounded-xl bg-white p-5">
            <h3 className="font-serif-display text-lg font-medium text-[#17161a]">
              {dayModal.mode === 'add' ? '新增一天' : '編輯當天標題'}
            </h3>
            <div className="mt-3 space-y-3">
              <div>
                <label className="mb-1 block text-xs text-[#6b6a72]">日期</label>
                <input
                  type="text"
                  value={dayModal.label}
                  onChange={(e) => setDayModal({ ...dayModal, label: e.target.value })}
                  placeholder="例如：12/13 (日)"
                  className="font-mono-tech w-full rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-3 py-2 text-sm focus:border-[#8a2233] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#6b6a72]">當天主題（選填）</label>
                <input
                  type="text"
                  value={dayModal.title}
                  onChange={(e) => setDayModal({ ...dayModal, title: e.target.value })}
                  placeholder="例如：台北 → 宜蘭 → 武陵農場"
                  className="w-full rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-3 py-2 text-sm focus:border-[#8a2233] focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDayModal(null)}
                className="rounded-lg px-3 py-1.5 text-sm text-[#6b6a72] hover:bg-[#f5f4f2]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={saveDayModal}
                className="rounded-lg bg-[#8a2233] px-4 py-1.5 text-sm font-medium text-white"
              >
                儲存
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={confirmDeleteDay && Boolean(activeDay)}
        title={`刪除「${activeDay?.label || ''}」？`}
        description="將移除這一天中的所有行程與備註。"
        confirmLabel="刪除"
        onConfirm={() => {
          if (activeDay) {
            onUpdateDays(days.filter((d) => d.id !== activeDay.id));
            setActiveDayIndex(Math.max(0, safeIndex - 1));
          }
          setConfirmDeleteDay(false);
        }}
        onCancel={() => setConfirmDeleteDay(false)}
      />

      {/* Comment Thread Modal */}
      {commentModal && (
        <CommentThreadModal
          open={true}
          targetType={commentModal.targetType}
          targetId={commentModal.targetId}
          targetLabel={commentModal.targetLabel}
          comments={comments}
          commentMode={commentMode}
          canReply={canComment}
          canDeleteComments={canDeleteComments}
          onClose={() => setCommentModal(null)}
          onAddComment={onAddComment}
          onDeleteComment={onDeleteComment}
        />
      )}
    </div>
  );
};

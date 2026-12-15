import React, { useEffect, useState } from 'react';
import { History, Plus, RotateCcw, X } from 'lucide-react';
import type { Trip } from '../types/travel';
import { useVisualViewportModal } from '../hooks/useVisualViewportModal';
import {
  listTripVersions,
  restoreTripVersion,
  saveTripVersion,
  type TripVersionMeta,
} from '../utils/versionHistory';
import { ConfirmDialog } from './ConfirmDialog';

interface VersionHistoryModalProps {
  open: boolean;
  trip: Trip | null;
  cloudEnabled: boolean;
  onClose: () => void;
  onRestored: (restoredTrip: Trip) => void;
}

function formatVersionTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${min}`;
}

function sourceLabel(source: string): string {
  if (source === 'manual') return '手動編輯';
  if (source === 'import') return '匯入';
  if (source === 'restore') return '還原備份';
  if (source === 'checkpoint') return '手動快照';
  if (source.startsWith('agent:')) return `AI (${source.slice(6)})`;
  return source;
}

export const VersionHistoryModal: React.FC<VersionHistoryModalProps> = ({
  open,
  trip,
  cloudEnabled,
  onClose,
  onRestored,
}) => {
  const [versions, setVersions] = useState<TripVersionMeta[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<TripVersionMeta | null>(null);
  const modalVp = useVisualViewportModal(open);

  useEffect(() => {
    if (!open || !trip) return;
    let cancelled = false;
    setLoading(true);
    listTripVersions(trip.id, cloudEnabled)
      .then((list) => {
        if (!cancelled) setVersions(list);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, trip?.id, cloudEnabled]);

  if (!open || !trip) return null;

  const handleManualSnapshot = async () => {
    setBusyId('__new__');
    try {
      const saved = await saveTripVersion(trip, 'checkpoint', '手動建立快照', cloudEnabled);
      if (saved) {
        setVersions((prev) => [saved, ...prev]);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmRestore = async () => {
    if (!confirmTarget) return;
    const target = confirmTarget;
    setConfirmTarget(null);
    setBusyId(target.id);
    try {
      const restored = await restoreTripVersion(trip.id, target.id, trip, cloudEnabled);
      if (restored) {
        onRestored(restored);
        onClose();
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 sm:items-center sm:p-4"
        style={modalVp.overlayStyle}
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`shadow-embedded flex max-h-[84dvh] w-full max-w-md flex-col rounded-t-2xl bg-white sm:rounded-2xl ${
            modalVp.keyboardOpen ? '' : 'safe-bottom'
          }`}
          style={modalVp.sheetStyle}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-[#e3e1dd] px-5 py-3.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <History className="h-4 w-4 text-[#8a2233]" />
                <h2 className="font-serif-display text-base font-medium text-[#17161a]">
                  版本紀錄
                </h2>
              </div>
              <p className="mt-0.5 truncate text-xs text-[#6b6a72]">
                {trip.title}（最多保留最近 25 筆）
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉"
              className="rounded-lg p-1 text-[#6b6a72] hover:bg-[#f5f4f2]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-5 py-3.5">
            {loading ? (
              <div className="py-10 text-center text-xs text-[#6b6a72]">載入紀錄中...</div>
            ) : versions.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#6b6a72]">
                目前還沒有歷史版本。每次完成編輯或匯入時會自動留存快照。
              </div>
            ) : (
              versions.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#e3e1dd] bg-[#f9f8f6] px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech text-[11px] text-[#6b6a72]">
                        {formatVersionTime(v.createdAt)}
                      </span>
                      <span className="rounded bg-[#8a2233]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#8a2233]">
                        {sourceLabel(v.source)}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-xs font-medium text-[#17161a]">
                      {v.summary || '自動快照'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => setConfirmTarget(v)}
                    className="flex shrink-0 items-center gap-1 rounded-lg border border-[#e3e1dd] bg-white px-2.5 py-1.5 text-xs font-medium text-[#17161a] hover:border-[#8a2233]/50 hover:text-[#8a2233] disabled:opacity-40"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {busyId === v.id ? '還原中...' : '還原'}
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="flex shrink-0 items-center justify-between border-t border-[#e3e1dd] px-5 py-3">
            <button
              type="button"
              disabled={busyId !== null}
              onClick={handleManualSnapshot}
              className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#8a2233] hover:bg-[#fcebf1] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              {busyId === '__new__' ? '建立中...' : '立即建立快照'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#8a2233] px-4 py-1.5 text-xs font-medium text-white"
            >
              關閉
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="還原到此版本？"
        description={
          confirmTarget
            ? `將把「${trip.title}」還原至 ${formatVersionTime(confirmTarget.createdAt)}（${confirmTarget.summary}）。還原前會自動備份目前狀態。`
            : undefined
        }
        confirmLabel="確定還原"
        onConfirm={handleConfirmRestore}
        onCancel={() => setConfirmTarget(null)}
      />
    </>
  );
};

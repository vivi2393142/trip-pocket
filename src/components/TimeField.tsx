import React, { useEffect, useRef, useState } from 'react';
import { Clock, X } from 'lucide-react';

interface TimeFieldProps {
  label: string;
  value: string; // 4-digit string like "0605" or ""
  onChange: (nextFourDigit: string) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const ITEM_HEIGHT = 36;

interface WheelColumnProps {
  items: string[];
  value: string;
  onSelect: (val: string) => void;
  label: string;
}

const WheelColumn: React.FC<WheelColumnProps> = ({ items, value, onSelect, label }) => {
  const listRef = useRef<HTMLDivElement>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(false);

  // Sync scroll position only on initial mount (modal open), never fighting active touch scroll
  useEffect(() => {
    const el = listRef.current;
    if (!el || mountedRef.current) return;
    mountedRef.current = true;
    const idx = Math.max(0, items.indexOf(value));
    el.scrollTop = idx * ITEM_HEIGHT;
  }, [items, value]);

  const handleScroll = () => {
    if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      const el = listRef.current;
      if (!el) return;
      const idx = Math.min(
        items.length - 1,
        Math.max(0, Math.round(el.scrollTop / ITEM_HEIGHT)),
      );
      const targetTop = idx * ITEM_HEIGHT;
      if (Math.abs(el.scrollTop - targetTop) > 1) {
        el.scrollTo({ top: targetTop, behavior: 'smooth' });
      }
      const next = items[idx];
      if (next && next !== value) {
        onSelect(next);
      }
    }, 100);
  };

  const scrollToItem = (idx: number) => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
    onSelect(items[idx]);
  };

  return (
    <div className="flex w-full flex-col items-center">
      <span className="mb-1 text-[11px] font-medium text-[#6b6a72]">{label}</span>
      <div className="relative h-[180px] w-full overflow-hidden">
        {/* Center iOS selection band */}
        <div className="pointer-events-none absolute inset-x-1 top-[72px] h-[36px] rounded-lg bg-[#f5f4f2] ring-1 ring-[#e3e1dd]" />

        <div
          ref={listRef}
          onScroll={handleScroll}
          className="no-scrollbar relative z-10 h-full w-full touch-pan-y snap-y snap-mandatory overflow-x-hidden overflow-y-auto py-[72px]"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {items.map((item, idx) => {
            const active = item === value;
            return (
              <button
                key={item}
                type="button"
                onClick={() => scrollToItem(idx)}
                className={`font-mono-tech flex h-[36px] w-full snap-center items-center justify-center text-center text-base transition-colors ${
                  active
                    ? 'font-bold text-[#17161a]'
                    : 'text-[#6b6a72]/55 hover:text-[#17161a]'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const TimeField: React.FC<TimeFieldProps> = ({ label, value, onChange }) => {
  const [open, setOpen] = useState(false);
  const [hour, setHour] = useState(value.length === 4 ? value.slice(0, 2) : '09');
  const [minute, setMinute] = useState(value.length === 4 ? value.slice(2, 4) : '00');

  const openPicker = () => {
    setHour(value.length === 4 ? value.slice(0, 2) : '09');
    setMinute(value.length === 4 ? value.slice(2, 4) : '00');
    setOpen(true);
  };

  return (
    <div>
      <label className="mb-1 block text-xs text-[#6b6a72]">{label}</label>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={openPicker}
          className="font-mono-tech flex w-full items-center justify-between rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-2.5 py-1.5 text-sm text-[#17161a] transition-colors hover:border-[#8a2233]/50"
        >
          <span className={value ? 'font-bold text-[#17161a]' : 'text-[#6b6a72]'}>
            {value.length === 4 ? `${value.slice(0, 2)}:${value.slice(2, 4)}` : value || '未設定'}
          </span>
          <Clock className="h-3.5 w-3.5 text-[#6b6a72]" />
        </button>
        {value && (
          <button
            type="button"
            title="清除時間"
            onClick={() => onChange('')}
            className="shrink-0 rounded-lg p-1.5 text-[#6b6a72] hover:bg-[#f5f4f2] hover:text-[#17161a]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/35 sm:items-center sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="shadow-embedded safe-bottom w-full max-w-xs rounded-t-2xl bg-white p-4 sm:rounded-2xl"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#e3e1dd] pb-2">
              <span className="font-serif-display text-base font-medium text-[#17161a]">
                {label}
              </span>
              <span className="font-mono-tech text-base font-bold text-[#8a2233]">
                {hour}:{minute}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 px-4">
              <WheelColumn items={HOURS} value={hour} onSelect={setHour} label="時" />
              <WheelColumn items={MINUTES} value={minute} onSelect={setMinute} label="分" />
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#e3e1dd] pt-3">
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="rounded-lg px-2.5 py-1 text-xs text-[#6b6a72] hover:bg-[#f5f4f2]"
              >
                清除時間
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange(`${hour}${minute}`);
                  setOpen(false);
                }}
                className="rounded-lg bg-[#8a2233] px-4 py-1.5 text-xs font-medium text-white"
              >
                確定
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

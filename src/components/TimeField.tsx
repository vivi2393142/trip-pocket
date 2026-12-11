import React, { useState } from 'react';
import { Clock, X } from 'lucide-react';

interface TimeFieldProps {
  label: string;
  value: string; // 4-digit string like "0605" or ""
  onChange: (nextFourDigit: string) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

export const TimeField: React.FC<TimeFieldProps> = ({ label, value, onChange }) => {
  const [open, setOpen] = useState(false);
  const [hour, setHour] = useState(value.length === 4 ? value.slice(0, 2) : '09');
  const [minute, setMinute] = useState(value.length === 4 ? value.slice(2, 4) : '00');

  const openPicker = () => {
    setHour(value.length === 4 ? value.slice(0, 2) : '09');
    setMinute(value.length === 4 ? value.slice(2, 4) : '00');
    setOpen(true);
  };

  const applyTime = (h: string, m: string) => {
    setHour(h);
    setMinute(m);
    onChange(`${h}${m}`);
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
            {value || '未設定'}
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
                {hour}{minute}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="mb-1 text-center text-[11px] text-[#6b6a72]">時</div>
                <div className="grid max-h-56 grid-cols-4 gap-1 overflow-y-auto p-0.5">
                  {HOURS.map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => applyTime(h, minute)}
                      className={`font-mono-tech rounded-md py-1.5 text-xs transition-colors ${
                        hour === h
                          ? 'bg-[#8a2233] font-bold text-white'
                          : 'bg-[#f5f4f2] text-[#17161a] hover:bg-[#e3e1dd]'
                      }`}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 text-center text-[11px] text-[#6b6a72]">分</div>
                <div className="grid max-h-56 grid-cols-3 gap-1 overflow-y-auto p-0.5">
                  {MINUTES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => applyTime(hour, m)}
                      className={`font-mono-tech rounded-md py-1.5 text-xs transition-colors ${
                        minute === m
                          ? 'bg-[#8a2233] font-bold text-white'
                          : 'bg-[#f5f4f2] text-[#17161a] hover:bg-[#e3e1dd]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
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
                className="rounded-lg bg-[#17161a] px-4 py-1.5 text-xs font-medium text-white"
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

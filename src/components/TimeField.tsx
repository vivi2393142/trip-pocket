import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { normalizeFourDigitTime } from '../utils/timeSort';

interface TimeFieldProps {
  label: string;
  value: string; // 4-digit string like "0605" or ""
  onChange: (nextFourDigit: string) => void;
}

function formatWithColon(fourDigit: string): string {
  if (fourDigit.length !== 4) return fourDigit;
  return `${fourDigit.slice(0, 2)}:${fourDigit.slice(2, 4)}`;
}

function clampValidTime(raw: string): string {
  const norm = normalizeFourDigitTime(raw);
  if (!norm) return '';
  const hh = Math.min(23, Math.max(0, Number(norm.slice(0, 2))));
  const mm = Math.min(59, Math.max(0, Number(norm.slice(2, 4))));
  return `${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}`;
}

export const TimeField: React.FC<TimeFieldProps> = ({ label, value, onChange }) => {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    if (!focused) {
      setDraft(value);
    }
  }, [value, focused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
    setDraft(digits);
    if (digits.length === 4) {
      onChange(clampValidTime(digits));
    } else if (digits.length === 0) {
      onChange('');
    }
  };

  const handleBlur = () => {
    setFocused(false);
    if (!draft) {
      onChange('');
      return;
    }
    const valid = clampValidTime(draft);
    setDraft(valid);
    onChange(valid);
  };

  const displayValue = focused ? draft : formatWithColon(value);

  return (
    <div>
      <label className="mb-1 block text-xs text-[#6b6a72]">{label}</label>
      <div className="flex items-center gap-1">
        <input
          type="text"
          name={`tp_tm_${label}`}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="none"
          data-form-type="other"
          maxLength={focused ? 4 : 5}
          value={displayValue}
          placeholder="如 0930"
          onFocus={() => {
            setFocused(true);
            setDraft(value);
          }}
          onChange={handleChange}
          onBlur={handleBlur}
          className="font-mono-tech w-full rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-2.5 py-1.5 text-sm font-bold text-[#17161a] placeholder:font-normal placeholder:text-[#6b6a72]/70 focus:border-[#8a2233] focus:outline-none"
        />
        {value && (
          <button
            type="button"
            title="清除時間"
            onClick={() => {
              setDraft('');
              onChange('');
            }}
            className="shrink-0 rounded-lg p-1.5 text-[#6b6a72] hover:bg-[#f5f4f2] hover:text-[#17161a]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

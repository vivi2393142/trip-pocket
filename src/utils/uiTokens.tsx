import React from 'react';
import {
  BedDouble,
  Bus,
  Car,
  CheckCircle2,
  Coffee,
  Compass,
  Footprints,
  MapPin,
  Minus,
  Mountain,
  Navigation,
  Plane,
  ShoppingBag,
  TrainFront,
  Utensils,
} from 'lucide-react';
import type { EntryKind, HighlightColor } from '../types/travel';

export const TRAVEL_ICONS: Array<{
  key: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'navigation', label: '路線', Icon: Navigation },
  { key: 'plane', label: '飛機', Icon: Plane },
  { key: 'train', label: '火車/高鐵', Icon: TrainFront },
  { key: 'bus', label: '巴士', Icon: Bus },
  { key: 'car', label: '開車', Icon: Car },
  { key: 'walk', label: '步行', Icon: Footprints },
  { key: 'utensils', label: '吃飯', Icon: Utensils },
  { key: 'coffee', label: '咖啡', Icon: Coffee },
  { key: 'spot', label: '景點', Icon: MapPin },
  { key: 'mountain', label: '山景/雪場', Icon: Mountain },
  { key: 'shopping', label: '購物', Icon: ShoppingBag },
  { key: 'bed', label: '住宿', Icon: BedDouble },
  { key: 'todo', label: '待辦', Icon: CheckCircle2 },
];

export function getEntryIcon(
  kind: EntryKind,
  customIcon?: string,
): React.ComponentType<{ className?: string }> {
  if (customIcon) {
    const found = TRAVEL_ICONS.find((i) => i.key === customIcon);
    if (found) return found.Icon;
  }
  if (kind === 'flight') return Plane;
  return (CATEGORY_META[kind] || CATEGORY_META.activity).Icon;
}

export const SELECTABLE_KINDS: Array<{
  key: EntryKind;
  label: string;
  bg: string;
  text: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'transport', label: '交通', bg: 'var(--tag-transport-bg)', text: 'var(--tag-transport-ink)', Icon: Navigation },
  { key: 'food', label: '吃飯', bg: 'var(--tag-food-bg)', text: 'var(--tag-food-ink)', Icon: Utensils },
  { key: 'spot', label: '景點', bg: 'var(--tag-spot-bg)', text: 'var(--tag-spot-ink)', Icon: MapPin },
  { key: 'activity', label: '活動', bg: 'var(--tag-activity-bg)', text: 'var(--tag-activity-ink)', Icon: Compass },
  { key: 'stay', label: '住宿', bg: 'var(--tag-stay-bg)', text: 'var(--tag-stay-ink)', Icon: BedDouble },
  { key: 'todo', label: '待辦', bg: 'var(--tag-todo-bg)', text: 'var(--tag-todo-ink)', Icon: CheckCircle2 },
  { key: 'none', label: '無', bg: 'var(--tag-none-bg)', text: 'var(--tag-none-ink)', Icon: Minus },
];

export const CATEGORY_META: Record<
  EntryKind,
  { label: string; bg: string; text: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  transport: { label: '交通', bg: 'var(--tag-transport-bg)', text: 'var(--tag-transport-ink)', Icon: Navigation },
  flight: { label: '交通', bg: 'var(--tag-transport-bg)', text: 'var(--tag-transport-ink)', Icon: Navigation },
  food: { label: '吃飯', bg: 'var(--tag-food-bg)', text: 'var(--tag-food-ink)', Icon: Utensils },
  spot: { label: '景點', bg: 'var(--tag-spot-bg)', text: 'var(--tag-spot-ink)', Icon: MapPin },
  activity: { label: '活動', bg: 'var(--tag-activity-bg)', text: 'var(--tag-activity-ink)', Icon: Compass },
  stay: { label: '住宿', bg: 'var(--tag-stay-bg)', text: 'var(--tag-stay-ink)', Icon: BedDouble },
  todo: { label: '待辦', bg: 'var(--tag-todo-bg)', text: 'var(--tag-todo-ink)', Icon: CheckCircle2 },
  confirmed: { label: '待辦', bg: 'var(--tag-todo-bg)', text: 'var(--tag-todo-ink)', Icon: CheckCircle2 },
  wishlist: { label: '景點', bg: 'var(--tag-spot-bg)', text: 'var(--tag-spot-ink)', Icon: MapPin },
  none: { label: '無', bg: 'transparent', text: 'var(--tag-none-ink)', Icon: Minus },
};

export const HIGHLIGHT_STYLES: Record<HighlightColor, { bg: string; border: string; label: string; swatch: string }> = {
  none: { bg: 'transparent', border: 'transparent', label: '無', swatch: '#ffffff' },
  yellow: { bg: '#fef7d6', border: '#f3df8a', label: '黃', swatch: '#fef0a6' },
  pink: { bg: '#fce9f0', border: '#f2bdd2', label: '粉', swatch: '#fad0e0' },
  green: { bg: '#e8f5e9', border: '#b5dfc0', label: '綠', swatch: '#ccebd4' },
  blue: { bg: '#e8f2fc', border: '#b7d6f5', label: '藍', swatch: '#cce1f9' },
};

export function renderFormattedText(text: string): React.ReactNode {
  // Support ==highlight==, ~~strikethrough~~, [label](url), and bare https:// URLs
  const parts = text.split(/(==[^=]+==|~~[^~]+~~|\[[^\]]+\]\(https?:\/\/[^)]+\)|https?:\/\/[^\s)]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('==') && part.endsWith('==') && part.length > 4) {
      return (
        <mark key={idx} className="rounded bg-[#fef0a6] px-1 text-[#17161a]">
          {part.slice(2, -2)}
        </mark>
      );
    }
    if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
      return (
        <del key={idx} className="text-[#6b6a72] line-through">
          {part.slice(2, -2)}
        </del>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-[#8a2233] underline"
        >
          {linkMatch[1]}
        </a>
      );
    }
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="break-all text-[#8a2233] underline"
        >
          {part}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

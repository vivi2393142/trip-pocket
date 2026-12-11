export type HighlightColor = 'none' | 'yellow' | 'pink' | 'green' | 'blue';

export type EntryKind =
  | 'transport'
  | 'flight'
  | 'food'
  | 'spot'
  | 'activity'
  | 'stay'
  | 'todo'
  | 'confirmed'
  | 'wishlist'
  | 'none';

export type SectionType = 'itinerary' | 'checklist' | 'packing' | 'notes';

export interface Section {
  id: string;
  key: string;
  type: SectionType;
  title: string;
  hiddenOnShare?: boolean;
  sortOrder: number;
}

export interface ChecklistItem {
  id: string;
  sectionKey: string;
  parentId: string | null;
  depth: number;
  text: string;
  linkUrl?: string;
  done: boolean;
  isHeading?: boolean;
  highlight: HighlightColor;
  sortOrder: number;
}

export interface Entry {
  id: string;
  startTime: string; // 4-digit string like "0605" or ""
  endTime: string; // 4-digit string like "0713" or ""
  kind: EntryKind;
  icon?: string;
  text: string;
  noteText: string;
  placeName: string;
  placeUrl: string;
  placeThumb: string | null;
  highlight: HighlightColor;
  sortOrder: number;
}

export interface Day {
  id: string;
  label: string; // e.g. "12/13 (日)"
  title: string; // e.g. "台北 → 宜蘭 → 武陵農場"
  sortOrder: number;
  entries: Entry[];
}

export interface NoteItem {
  id: string;
  sectionKey?: string;
  text: string;
  highlight: HighlightColor;
  sortOrder: number;
}

export interface PackingItem {
  id: string;
  parentId: string | null;
  depth: number;
  text: string;
  done: boolean;
  highlight: HighlightColor;
  sortOrder: number;
}

export interface PackingGroup {
  id: string;
  name: string;
  sortOrder: number;
  items: PackingItem[];
}

export interface TripComment {
  id: string;
  tripId: string;
  targetType: 'day' | 'entry' | 'section' | 'trip';
  targetId: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface Trip {
  id: string;
  title: string;
  datesLabel: string;
  shareToken?: string;
  archived?: boolean;
  sortOrder: number;
  updatedAt: string;
  sections: Section[];
  checklistItems: ChecklistItem[];
  days: Day[];
  notes: NoteItem[];
  packingGroups: PackingGroup[];
}

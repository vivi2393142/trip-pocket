import type { Trip } from '../types/travel';

export const DEFAULT_PACKING_GROUP_NAMES = [
  '證件',
  '隨身用品',
  '衣物',
  '藥品',
  '旅遊及戶外用品',
  '生活用品',
  '電器及 3C',
];

export function createSeedTrips(): Trip[] {
  const demoTrip: Trip = {
    id: 'seed-kyoto-demo',
    title: '京都三日小旅行（範例）',
    datesLabel: '11/20–11/22',
    sortOrder: 0,
    updatedAt: '2026-12-11T00:00:00.000Z',
    sections: [
      { id: 'demo-sec-it', key: 'itinerary', type: 'itinerary', title: '行程', sortOrder: 0 },
      { id: 'demo-sec-td', key: 'todos', type: 'checklist', title: '待辦', sortOrder: 1 },
      { id: 'demo-sec-pk', key: 'packing', type: 'packing', title: '行李', sortOrder: 2 },
      { id: 'demo-sec-nt', key: 'notes', type: 'notes', title: '備註', sortOrder: 3 },
    ],
    checklistItems: [
      { id: 'demo-t1', sectionKey: 'todos', parentId: null, depth: 0, text: '確認護照效期（六個月以上）', done: true, highlight: 'none', sortOrder: 0 },
      { id: 'demo-t2', sectionKey: 'todos', parentId: null, depth: 0, text: '預訂機場交通票券', done: false, highlight: 'yellow', sortOrder: 1 },
      { id: 'demo-t3', sectionKey: 'todos', parentId: null, depth: 0, text: '開通手機漫遊 / eSIM', done: false, highlight: 'none', sortOrder: 2 },
    ],
    days: [
      {
        id: 'demo-d1',
        label: '11/20 (五)',
        title: '抵達京都 → 祇園散步',
        sortOrder: 0,
        entries: [
          {
            id: 'demo-e1',
            startTime: '0930',
            endTime: '1300',
            kind: 'flight',
            text: '去程班機（範例）',
            noteText: '建議提前 2.5 小時抵達機場報到',
            placeName: '',
            placeUrl: '',
            placeThumb: null,
            highlight: 'none',
            sortOrder: 0,
          },
          {
            id: 'demo-e2',
            startTime: '1500',
            endTime: '',
            kind: 'stay',
            text: '飯店 Check-in',
            noteText: '先寄放行李後再出門散步',
            placeName: '',
            placeUrl: '',
            placeThumb: null,
            highlight: 'none',
            sortOrder: 1,
          },
          {
            id: 'demo-e3',
            startTime: '1800',
            endTime: '',
            kind: 'food',
            text: '晚餐：先斗町周邊',
            noteText: '',
            placeName: '',
            placeUrl: '',
            placeThumb: null,
            highlight: 'none',
            sortOrder: 2,
          },
        ],
      },
      {
        id: 'demo-d2',
        label: '11/21 (六)',
        title: '清水寺 → 嵐山',
        sortOrder: 1,
        entries: [
          {
            id: 'demo-e4',
            startTime: '0830',
            endTime: '',
            kind: 'activity',
            text: '清水寺與二年坂散步',
            noteText: '早上人潮較少，適合拍照',
            placeName: '',
            placeUrl: '',
            placeThumb: null,
            highlight: 'none',
            sortOrder: 0,
          },
          {
            id: 'demo-e5',
            startTime: '1400',
            endTime: '',
            kind: 'transport',
            text: '搭車前往嵐山竹林',
            noteText: '',
            placeName: '',
            placeUrl: '',
            placeThumb: null,
            highlight: 'none',
            sortOrder: 1,
          },
        ],
      },
      {
        id: 'demo-d3',
        label: '11/22 (日)',
        title: '市區採買 → 返程',
        sortOrder: 2,
        entries: [
          {
            id: 'demo-e6',
            startTime: '1030',
            endTime: '',
            kind: 'activity',
            text: '錦市場早午餐與伴手禮',
            noteText: '',
            placeName: '',
            placeUrl: '',
            placeThumb: null,
            highlight: 'none',
            sortOrder: 0,
          },
        ],
      },
    ],
    notes: [
      {
        id: 'demo-n1',
        sectionKey: 'notes',
        text: '- 這是範例行程，點擊右上角「編輯」即可自由修改，或從左上角選單「匯入備忘錄 (.md)」匯入自己的旅程。',
        highlight: 'none',
        sortOrder: 0,
      },
    ],
    packingGroups: [
      {
        id: 'demo-pg-1',
        name: '證件與隨身',
        sortOrder: 0,
        items: [
          { id: 'demo-pi-1', parentId: null, depth: 0, text: '護照', done: false, highlight: 'none', sortOrder: 0 },
          { id: 'demo-pi-2', parentId: null, depth: 0, text: '行動電源', done: false, highlight: 'none', sortOrder: 1 },
        ],
      },
    ],
  };

  return [demoTrip];
}

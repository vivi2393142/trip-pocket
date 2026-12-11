import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isCloudConfigured } from './_auth.js';
import { ensureSchema, getDb } from './_db.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  if (!token) {
    return res.status(400).json({ error: 'Missing share token' });
  }

  if (!isCloudConfigured()) {
    return res.status(200).json({ cloudConfigured: false, trip: null });
  }

  try {
    const db = getDb();
    await ensureSchema(db);

  const tripRes = await db.execute({
    sql: 'SELECT * FROM trips WHERE share_token = ? LIMIT 1',
    args: [token],
  });
  const tripRow = tripRes.rows[0] as any;
  if (!tripRow) {
    return res.status(404).json({ error: '找不到分享的旅程或連結已關閉' });
  }

  const [sectionsRes, checklistRes, daysRes, notesRes, packingGroupsRes] = await db.batch(
    [
      { sql: 'SELECT * FROM sections WHERE trip_id = ? ORDER BY sort_order ASC', args: [tripRow.id] },
      { sql: 'SELECT * FROM checklist_items WHERE trip_id = ? ORDER BY sort_order ASC', args: [tripRow.id] },
      { sql: 'SELECT * FROM days WHERE trip_id = ? ORDER BY sort_order ASC', args: [tripRow.id] },
      { sql: 'SELECT * FROM notes WHERE trip_id = ? ORDER BY sort_order ASC', args: [tripRow.id] },
      { sql: 'SELECT * FROM packing_groups WHERE trip_id = ? ORDER BY sort_order ASC', args: [tripRow.id] },
    ],
    'read',
  );

  const visibleSections = sectionsRes.rows.filter((s: any) => !s.hidden_on_share);
  const visibleKeys = new Set(visibleSections.map((s: any) => s.key as string));

  const dayIds = daysRes.rows.map((d: any) => d.id as string);
  let entries: any[] = [];
  if (dayIds.length > 0 && visibleKeys.has('itinerary')) {
    const placeholders = dayIds.map(() => '?').join(',');
    const entriesRes = await db.execute({
      sql: `SELECT * FROM entries WHERE day_id IN (${placeholders}) ORDER BY sort_order ASC`,
      args: dayIds,
    });
    entries = entriesRes.rows as any[];
  }

  const groupIds = packingGroupsRes.rows.map((g: any) => g.id as string);
  let packingItems: any[] = [];
  if (groupIds.length > 0 && visibleKeys.has('packing')) {
    const placeholders = groupIds.map(() => '?').join(',');
    const itemsRes = await db.execute({
      sql: `SELECT * FROM packing_items WHERE group_id IN (${placeholders}) ORDER BY sort_order ASC`,
      args: groupIds,
    });
    packingItems = itemsRes.rows as any[];
  }

  return res.status(200).json({
    cloudConfigured: true,
    trip: {
      id: tripRow.id,
      title: tripRow.title,
      datesLabel: tripRow.dates_label || '',
      sortOrder: Number(tripRow.sort_order) || 0,
      updatedAt: tripRow.updated_at,
      sections: visibleSections.map((s: any) => ({
        id: s.id,
        key: s.key,
        type: s.type,
        title: s.title,
        sortOrder: Number(s.sort_order) || 0,
      })),
      checklistItems: checklistRes.rows
        .filter((c: any) => visibleKeys.has(c.section_key as string))
        .map((c: any) => ({
          id: c.id,
          sectionKey: c.section_key,
          parentId: c.parent_id || null,
          depth: Number(c.depth) || 0,
          text: c.text,
          linkUrl: c.link_url || undefined,
          done: Boolean(c.done),
          highlight: c.highlight,
          sortOrder: Number(c.sort_order) || 0,
        })),
      days: visibleKeys.has('itinerary')
        ? daysRes.rows.map((d: any) => ({
            id: d.id,
            label: d.label,
            title: d.title || '',
            sortOrder: Number(d.sort_order) || 0,
            entries: entries
              .filter((e: any) => e.day_id === d.id)
              .map((e: any) => ({
                id: e.id,
                startTime: e.start_time || '',
                endTime: e.end_time || '',
                kind: e.kind,
                text: e.text,
                noteText: e.note_text || '',
                placeName: e.place_name || '',
                placeUrl: e.place_url || '',
                placeThumb: e.place_thumb || null,
                highlight: e.highlight,
                sortOrder: Number(e.sort_order) || 0,
              })),
          }))
        : [],
      notes: notesRes.rows
        .filter((n: any) => visibleKeys.has((n.section_key as string) || 'notes'))
        .map((n: any) => ({
          id: n.id,
          sectionKey: n.section_key || 'notes',
          text: n.text,
          highlight: n.highlight,
          sortOrder: Number(n.sort_order) || 0,
        })),
      packingGroups: visibleKeys.has('packing')
        ? packingGroupsRes.rows.map((g: any) => ({
            id: g.id,
            name: g.name,
            sortOrder: Number(g.sort_order) || 0,
            items: packingItems
              .filter((p: any) => p.group_id === g.id)
              .map((p: any) => ({
                id: p.id,
                parentId: p.parent_id || null,
                depth: Number(p.depth) || 0,
                text: p.text,
                done: Boolean(p.done),
                highlight: p.highlight,
                sortOrder: Number(p.sort_order) || 0,
              })),
          }))
        : [],
    },
  });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Internal server error' });
  }
}

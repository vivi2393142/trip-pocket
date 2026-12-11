import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { InStatement } from '@libsql/client/web';
import { isCloudConfigured, verifyRequestSession } from './_auth.js';
import { ensureSchema, getDb } from './_db.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!(await verifyRequestSession(req))) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (!isCloudConfigured()) {
    return res.status(200).json({ cloudConfigured: false, trips: [] });
  }

  const db = getDb();
  await ensureSchema(db);

  if (req.method === 'GET') {
    const [tripsRes, sectionsRes, checklistRes, daysRes, entriesRes, notesRes, packingGroupsRes, packingItemsRes] =
      await db.batch(
        [
          'SELECT * FROM trips ORDER BY sort_order ASC',
          'SELECT * FROM sections ORDER BY sort_order ASC',
          'SELECT * FROM checklist_items ORDER BY sort_order ASC',
          'SELECT * FROM days ORDER BY sort_order ASC',
          'SELECT * FROM entries ORDER BY sort_order ASC',
          'SELECT * FROM notes ORDER BY sort_order ASC',
          'SELECT * FROM packing_groups ORDER BY sort_order ASC',
          'SELECT * FROM packing_items ORDER BY sort_order ASC',
        ],
        'read',
      );

    const trips = tripsRes.rows;
    const sections = sectionsRes.rows;
    const checklistItems = checklistRes.rows;
    const days = daysRes.rows;
    const entries = entriesRes.rows;
    const notes = notesRes.rows;
    const packingGroups = packingGroupsRes.rows;
    const packingItems = packingItemsRes.rows;

    const mappedTrips = trips.map((t: any) => {
      const tDays = days
        .filter((d: any) => d.trip_id === t.id)
        .map((d: any) => ({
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
        }));

      const tPackingGroups = packingGroups
        .filter((g: any) => g.trip_id === t.id)
        .map((g: any) => ({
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
        }));

      return {
        id: t.id,
        title: t.title,
        datesLabel: t.dates_label || '',
        shareToken: t.share_token || undefined,
        archived: Boolean(t.archived),
        sortOrder: Number(t.sort_order) || 0,
        updatedAt: t.updated_at,
        sections: sections
          .filter((s: any) => s.trip_id === t.id)
          .map((s: any) => ({
            id: s.id,
            key: s.key,
            type: s.type,
            title: s.title,
            hiddenOnShare: Boolean(s.hidden_on_share),
            sortOrder: Number(s.sort_order) || 0,
          })),
        checklistItems: checklistItems
          .filter((c: any) => c.trip_id === t.id)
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
        days: tDays,
        notes: notes
          .filter((n: any) => n.trip_id === t.id)
          .map((n: any) => ({
            id: n.id,
            sectionKey: n.section_key || 'notes',
            text: n.text,
            highlight: n.highlight,
            sortOrder: Number(n.sort_order) || 0,
          })),
        packingGroups: tPackingGroups,
      };
    });

    return res.status(200).json({
      cloudConfigured: true,
      trips: mappedTrips,
    });
  }

  if (req.method === 'POST') {
    const { trips } = (req.body || {}) as { trips?: any[] };
    if (!Array.isArray(trips)) {
      return res.status(400).json({ error: 'Invalid payload' });
    }

    // Atomic replace-all sync (leaves trip_comments untouched)
    const statements: InStatement[] = [
      'DELETE FROM packing_items',
      'DELETE FROM packing_groups',
      'DELETE FROM notes',
      'DELETE FROM entries',
      'DELETE FROM days',
      'DELETE FROM checklist_items',
      'DELETE FROM sections',
      'DELETE FROM trips',
    ];

    for (let tIdx = 0; tIdx < trips.length; tIdx++) {
      const trip = trips[tIdx];
      statements.push({
        sql: `INSERT INTO trips (id, title, dates_label, share_token, archived, sort_order, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [
          trip.id,
          trip.title,
          trip.datesLabel || '',
          trip.shareToken || null,
          trip.archived ? 1 : 0,
          tIdx,
          trip.updatedAt || new Date().toISOString(),
        ],
      });

      for (let idx = 0; idx < (trip.sections || []).length; idx++) {
        const s = trip.sections[idx];
        statements.push({
          sql: `INSERT INTO sections (id, trip_id, key, type, title, hidden_on_share, sort_order)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [s.id, trip.id, s.key, s.type, s.title, s.hiddenOnShare ? 1 : 0, idx],
        });
      }

      for (let idx = 0; idx < (trip.checklistItems || []).length; idx++) {
        const c = trip.checklistItems[idx];
        statements.push({
          sql: `INSERT INTO checklist_items (id, trip_id, section_key, parent_id, depth, text, link_url, done, highlight, sort_order)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            c.id,
            trip.id,
            c.sectionKey,
            c.parentId || null,
            c.depth || 0,
            c.text,
            c.linkUrl || null,
            c.done ? 1 : 0,
            c.highlight || 'none',
            idx,
          ],
        });
      }

      for (let idx = 0; idx < (trip.days || []).length; idx++) {
        const d = trip.days[idx];
        statements.push({
          sql: `INSERT INTO days (id, trip_id, label, title, sort_order)
                VALUES (?, ?, ?, ?, ?)`,
          args: [d.id, trip.id, d.label, d.title || '', idx],
        });

        for (let eIdx = 0; eIdx < (d.entries || []).length; eIdx++) {
          const e = d.entries[eIdx];
          statements.push({
            sql: `INSERT INTO entries (id, day_id, start_time, end_time, kind, text, note_text, place_name, place_url, place_thumb, highlight, sort_order)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [
              e.id,
              d.id,
              e.startTime || '',
              e.endTime || '',
              e.kind || 'activity',
              e.text,
              e.noteText || '',
              e.placeName || '',
              e.placeUrl || '',
              e.placeThumb || null,
              e.highlight || 'none',
              eIdx,
            ],
          });
        }
      }

      for (let idx = 0; idx < (trip.notes || []).length; idx++) {
        const n = trip.notes[idx];
        statements.push({
          sql: `INSERT INTO notes (id, trip_id, section_key, text, highlight, sort_order)
                VALUES (?, ?, ?, ?, ?, ?)`,
          args: [n.id, trip.id, n.sectionKey || 'notes', n.text, n.highlight || 'none', idx],
        });
      }

      for (let idx = 0; idx < (trip.packingGroups || []).length; idx++) {
        const g = trip.packingGroups[idx];
        statements.push({
          sql: `INSERT INTO packing_groups (id, trip_id, name, sort_order)
                VALUES (?, ?, ?, ?)`,
          args: [g.id, trip.id, g.name, idx],
        });

        for (let pIdx = 0; pIdx < (g.items || []).length; pIdx++) {
          const p = g.items[pIdx];
          statements.push({
            sql: `INSERT INTO packing_items (id, group_id, parent_id, depth, text, done, highlight, sort_order)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [
              p.id,
              g.id,
              p.parentId || null,
              p.depth || 0,
              p.text,
              p.done ? 1 : 0,
              p.highlight || 'none',
              pIdx,
            ],
          });
        }
      }
    }

    await db.batch(statements, 'write');
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

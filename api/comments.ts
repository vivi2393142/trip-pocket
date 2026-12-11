import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'node:crypto';
import { isCloudConfigured, verifyRequestSession } from './_auth.js';
import { ensureSchema, getDb } from './_db.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!isCloudConfigured()) {
    return res.status(200).json({ cloudConfigured: false, comments: [] });
  }

  const db = getDb();
  await ensureSchema(db);

  if (req.method === 'GET') {
    const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    const tripIdParam = typeof req.query.tripId === 'string' ? req.query.tripId.trim() : '';

    let targetTripId = '';
    if (token) {
      const tripRes = await db.execute({
        sql: 'SELECT id FROM trips WHERE share_token = ? LIMIT 1',
        args: [token],
      });
      const trip = tripRes.rows[0] as any;
      if (!trip) return res.status(404).json({ error: 'Not found' });
      targetTripId = trip.id;
    } else if (tripIdParam) {
      if (!(await verifyRequestSession(req))) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
      targetTripId = tripIdParam;
    } else {
      return res.status(400).json({ error: 'Missing tripId or token' });
    }

    const rowsRes = await db.execute({
      sql: 'SELECT * FROM trip_comments WHERE trip_id = ? ORDER BY created_at ASC',
      args: [targetTripId],
    });

    return res.status(200).json({
      cloudConfigured: true,
      comments: rowsRes.rows.map((r: any) => ({
        id: r.id,
        tripId: r.trip_id,
        targetType: r.target_type,
        targetId: r.target_id,
        author: r.author,
        text: r.text,
        createdAt: r.created_at,
      })),
    });
  }

  if (req.method === 'POST') {
    const { token, tripId, targetType, targetId, author, text } = (req.body || {}) as {
      token?: string;
      tripId?: string;
      targetType?: 'day' | 'entry' | 'section' | 'trip';
      targetId?: string;
      author?: string;
      text?: string;
    };

    if (
      (!token && !tripId) ||
      (targetType !== 'day' && targetType !== 'entry' && targetType !== 'section' && targetType !== 'trip') ||
      !targetId ||
      !author?.trim() ||
      !text?.trim()
    ) {
      return res.status(400).json({ error: 'Invalid comment payload' });
    }

    let targetTripId = '';
    if (token) {
      const tripRes = await db.execute({
        sql: 'SELECT id FROM trips WHERE share_token = ? LIMIT 1',
        args: [token],
      });
      const trip = tripRes.rows[0] as any;
      if (!trip) {
        return res.status(404).json({ error: '分享連結無效或已關閉' });
      }
      targetTripId = trip.id;
    } else if (tripId) {
      if (!(await verifyRequestSession(req))) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
      targetTripId = tripId;
    }

    const id = crypto.randomUUID();
    const cleanAuthor = author.trim().slice(0, 30);
    const cleanText = text.trim().slice(0, 500);
    const createdAt = new Date().toISOString();

    await db.execute({
      sql: `INSERT INTO trip_comments (id, trip_id, target_type, target_id, author, text, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [id, targetTripId, targetType, targetId, cleanAuthor, cleanText, createdAt],
    });

    return res.status(200).json({
      cloudConfigured: true,
      comment: {
        id,
        tripId: targetTripId,
        targetType,
        targetId,
        author: cleanAuthor,
        text: cleanText,
        createdAt,
      },
    });
  }

  if (req.method === 'DELETE') {
    if (!(await verifyRequestSession(req))) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const id = typeof req.query.id === 'string' ? req.query.id.trim() : '';
    if (!id) return res.status(400).json({ error: 'Missing id' });
    await db.execute({ sql: 'DELETE FROM trip_comments WHERE id = ?', args: [id] });
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

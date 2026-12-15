import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'node:crypto';
import { isCloudConfigured, verifyRequestSession } from './_auth.js';
import { ensureSchema, getDb } from './_db.js';

const MAX_VERSIONS_PER_TRIP = 25;

async function pruneOldVersions(db: ReturnType<typeof getDb>, tripId: string) {
  await db.execute({
    sql: `DELETE FROM trip_versions
          WHERE trip_id = ?
            AND id NOT IN (
              SELECT id FROM trip_versions
              WHERE trip_id = ?
              ORDER BY created_at DESC
              LIMIT ?
            )`,
    args: [tripId, tripId, MAX_VERSIONS_PER_TRIP],
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!(await verifyRequestSession(req))) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (!isCloudConfigured()) {
    return res.status(200).json({ cloudConfigured: false, versions: [] });
  }

  const db = getDb();
  await ensureSchema(db);

  if (req.method === 'GET') {
    const tripId = typeof req.query.tripId === 'string' ? req.query.tripId.trim() : '';
    if (!tripId) {
      return res.status(400).json({ error: 'Missing tripId' });
    }

    const result = await db.execute({
      sql: `SELECT id, trip_id, source, summary, created_at
            FROM trip_versions
            WHERE trip_id = ?
            ORDER BY created_at DESC
            LIMIT ?`,
      args: [tripId, MAX_VERSIONS_PER_TRIP],
    });

    return res.status(200).json({
      cloudConfigured: true,
      versions: result.rows.map((r: any) => ({
        id: r.id,
        tripId: r.trip_id,
        source: r.source || 'manual',
        summary: r.summary || '',
        createdAt: r.created_at,
      })),
    });
  }

  if (req.method === 'POST') {
    const { tripId, source, summary, snapshot } = (req.body || {}) as {
      tripId?: string;
      source?: string;
      summary?: string;
      snapshot?: unknown;
    };

    if (!tripId || !snapshot) {
      return res.status(400).json({ error: 'Missing tripId or snapshot' });
    }

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await db.execute({
      sql: `INSERT INTO trip_versions (id, trip_id, source, summary, snapshot_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        id,
        tripId,
        (source || 'manual').slice(0, 40),
        (summary || '自動快照').slice(0, 120),
        JSON.stringify(snapshot),
        createdAt,
      ],
    });

    await pruneOldVersions(db, tripId);

    return res.status(200).json({
      cloudConfigured: true,
      version: {
        id,
        tripId,
        source: source || 'manual',
        summary: summary || '自動快照',
        createdAt,
      },
    });
  }

  if (req.method === 'PUT') {
    const { tripId, versionId, currentSnapshot } = (req.body || {}) as {
      tripId?: string;
      versionId?: string;
      currentSnapshot?: unknown;
    };

    if (!tripId || !versionId) {
      return res.status(400).json({ error: 'Missing tripId or versionId' });
    }

    const targetRes = await db.execute({
      sql: `SELECT snapshot_json FROM trip_versions WHERE id = ? AND trip_id = ? LIMIT 1`,
      args: [versionId, tripId],
    });
    const row = targetRes.rows[0] as any;
    if (!row?.snapshot_json) {
      return res.status(404).json({ error: 'Version not found' });
    }

    if (currentSnapshot) {
      await db.execute({
        sql: `INSERT INTO trip_versions (id, trip_id, source, summary, snapshot_json, created_at)
              VALUES (?, ?, 'restore', '還原前自動備份', ?, ?)`,
        args: [crypto.randomUUID(), tripId, JSON.stringify(currentSnapshot), new Date().toISOString()],
      });
      await pruneOldVersions(db, tripId);
    }

    const restoredTrip = JSON.parse(String(row.snapshot_json));
    return res.status(200).json({
      cloudConfigured: true,
      trip: restoredTrip,
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

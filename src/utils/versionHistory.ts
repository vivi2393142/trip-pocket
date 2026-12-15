import type { Trip } from '../types/travel';

export interface TripVersionMeta {
  id: string;
  tripId: string;
  source: string;
  summary: string;
  createdAt: string;
}

interface LocalTripVersion extends TripVersionMeta {
  snapshot: Trip;
}

const MAX_LOCAL_VERSIONS = 10;

function localKey(tripId: string): string {
  return `tp_versions_${tripId}`;
}

function readLocalVersions(tripId: string): LocalTripVersion[] {
  try {
    const raw = localStorage.getItem(localKey(tripId));
    const parsed = raw ? (JSON.parse(raw) as LocalTripVersion[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalVersions(tripId: string, list: LocalTripVersion[]) {
  try {
    localStorage.setItem(localKey(tripId), JSON.stringify(list.slice(0, MAX_LOCAL_VERSIONS)));
  } catch {
    // ignore storage quota errors
  }
}

export async function saveTripVersion(
  trip: Trip,
  source: string,
  summary: string,
  cloudEnabled: boolean,
): Promise<TripVersionMeta | null> {
  const localEntry: LocalTripVersion = {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    tripId: trip.id,
    source,
    summary,
    createdAt: new Date().toISOString(),
    snapshot: trip,
  };

  const existing = readLocalVersions(trip.id);
  writeLocalVersions(trip.id, [localEntry, ...existing]);

  if (navigator.onLine && cloudEnabled) {
    try {
      const res = await fetch('/api/versions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tripId: trip.id,
          source,
          summary,
          snapshot: trip,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { version?: TripVersionMeta };
        if (data.version) return data.version;
      }
    } catch {
      // keep local fallback
    }
  }

  return {
    id: localEntry.id,
    tripId: localEntry.tripId,
    source: localEntry.source,
    summary: localEntry.summary,
    createdAt: localEntry.createdAt,
  };
}

export async function listTripVersions(
  tripId: string,
  cloudEnabled: boolean,
): Promise<TripVersionMeta[]> {
  if (navigator.onLine && cloudEnabled) {
    try {
      const res = await fetch(`/api/versions?tripId=${encodeURIComponent(tripId)}`);
      if (res.ok) {
        const data = (await res.json()) as {
          cloudConfigured?: boolean;
          versions?: TripVersionMeta[];
        };
        if (data.cloudConfigured && Array.isArray(data.versions)) {
          return data.versions;
        }
      }
    } catch {
      // fallback to local
    }
  }

  return readLocalVersions(tripId).map(({ id, tripId: tid, source, summary, createdAt }) => ({
    id,
    tripId: tid,
    source,
    summary,
    createdAt,
  }));
}

export async function restoreTripVersion(
  tripId: string,
  versionId: string,
  currentTrip: Trip,
  cloudEnabled: boolean,
): Promise<Trip | null> {
  if (navigator.onLine && cloudEnabled) {
    try {
      const res = await fetch('/api/versions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tripId,
          versionId,
          currentSnapshot: currentTrip,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { trip?: Trip };
        if (data.trip) return data.trip;
      }
    } catch {
      // fallback to local
    }
  }

  const list = readLocalVersions(tripId);
  const target = list.find((v) => v.id === versionId);
  if (!target) return null;

  const backup: LocalTripVersion = {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-bak`,
    tripId,
    source: 'restore',
    summary: '還原前自動備份',
    createdAt: new Date().toISOString(),
    snapshot: currentTrip,
  };
  writeLocalVersions(tripId, [backup, ...list]);
  return target.snapshot;
}

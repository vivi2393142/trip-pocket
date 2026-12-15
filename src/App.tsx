import { useCallback, useEffect, useRef, useState } from 'react';
import { Lock, MessageSquarePlus } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { CommentsBoardView } from './components/CommentsBoardView';
import { Header } from './components/Header';
import { ItineraryView } from './components/ItineraryView';
import { PageEditorView, type PageCopySource } from './components/PageEditorView';
import { SectionTabs } from './components/SectionTabs';
import { VersionHistoryModal } from './components/VersionHistoryModal';
import { createSeedTrips } from './data/seedTrips';
import { getMetaFlag, loadTripsFromIdb, saveTripsToIdb, setMetaFlag } from './db/indexedDb';
import type { SectionType, Trip, TripComment } from './types/travel';
import { parseAppleNotesMarkdown } from './utils/importMarkdown';
import { getShareTokenFromLocation, initLiffAndGetDisplayName, isLiffBrowser } from './utils/liff';
import { markdownToTiptapHtml, sectionToMarkdown } from './utils/pageMarkdown';
import { saveTripVersion } from './utils/versionHistory';

function uid(): string {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function App() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [activeTripId, setActiveTripId] = useState<string>('');
  const [activeSectionKey, setActiveSectionKey] = useState<string>('itinerary');
  const [editMode, setEditMode] = useState<boolean>(false);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const editSessionRef = useRef<{ tripId: string; updatedAt: string; lastAutoSaveAt: number } | null>(null);
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'offline'>(
    navigator.onLine ? 'local' : 'offline',
  );
  const [authState, setAuthState] = useState<'checking' | 'ok' | 'required'>('ok');
  const [authMethods, setAuthMethods] = useState<{ googleEnabled: boolean; passcodeEnabled: boolean }>({
    googleEnabled: false,
    passcodeEnabled: true,
  });
  const [cloudEnabled, setCloudEnabled] = useState<boolean>(false);
  const [ready, setReady] = useState<boolean>(false);
  const [sharedTrip, setSharedTrip] = useState<Trip | null>(null);
  const [shareError, setShareError] = useState<string>('');
  const [comments, setComments] = useState<TripComment[]>([]);
  const [commentMode, setCommentMode] = useState<boolean>(false);
  const [previewShare, setPreviewShare] = useState<boolean>(false);
  const [showComments, setShowComments] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('tp_show_comments');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const toggleShowComments = () => {
    setShowComments((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('tp_show_comments', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };
  const [jumpTarget, setJumpTarget] = useState<{ dayId: string; entryId?: string; nonce: number } | null>(null);
  const [vvHeight, setVvHeight] = useState<number | null>(null);
  const tabSwipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const fetchedOgKeysRef = useRef<Set<string>>(new Set());
  const shareTokenParam = getShareTokenFromLocation();
  const inLiff = isLiffBrowser();

  const stepSectionTab = (sections: Trip['sections'], currentKey: string, delta: -1 | 1) => {
    const orderedKeys = [...sections.map((s) => s.key), '__comments__'];
    const idx = orderedKeys.indexOf(currentKey);
    if (idx === -1) return;
    const nextIdx = idx + delta;
    if (nextIdx >= 0 && nextIdx < orderedKeys.length) {
      setActiveSectionKey(orderedKeys[nextIdx]);
    }
  };

  const makeTabSwipeHandlers = (
    sections: Trip['sections'],
    currentKey: string,
    disabled: boolean,
  ) => {
    if (disabled) return {};
    return {
      onTouchStart: (e: React.TouchEvent) => {
        if (e.touches.length !== 1) return;
        tabSwipeStartRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
        };
      },
      onTouchEnd: (e: React.TouchEvent) => {
        const start = tabSwipeStartRef.current;
        tabSwipeStartRef.current = null;
        if (!start || e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - start.x;
        const dy = e.changedTouches[0].clientY - start.y;
        if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        stepSectionTab(sections, currentKey, dx < 0 ? 1 : -1);
      },
    };
  };

  // Initial load: Handle ?share= read-only view OR normal Local-First IndexedDB
  useEffect(() => {
    (async () => {
      if (shareTokenParam) {
        const cacheKey = `tp_shared_cache_${shareTokenParam}`;
        let hasCachedShare = false;
        try {
          const cachedRaw = localStorage.getItem(cacheKey);
          if (cachedRaw) {
            const cachedTrip = JSON.parse(cachedRaw) as Trip;
            if (cachedTrip?.id) {
              setSharedTrip(cachedTrip);
              setActiveSectionKey(cachedTrip.sections[0]?.key || 'itinerary');
              setReady(true);
              hasCachedShare = true;
            }
          }
        } catch {
          // ignore invalid cache
        }

        initLiffAndGetDisplayName().then((displayName) => {
          if (!displayName) return;
          try {
            if (!localStorage.getItem('tp_comment_author')) {
              localStorage.setItem('tp_comment_author', displayName);
            }
          } catch {
            // ignore
          }
        });
        try {
          const res = await fetch(`/api/share?token=${encodeURIComponent(shareTokenParam)}`);
          if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
            const data = (await res.json()) as { cloudConfigured?: boolean; trip?: Trip | null; error?: string };
            if (data.trip) {
              setSharedTrip(data.trip);
              if (!hasCachedShare) {
                setActiveSectionKey(data.trip.sections[0]?.key || 'itinerary');
              }
              try {
                localStorage.setItem(cacheKey, JSON.stringify(data.trip));
              } catch {
                // ignore quota errors
              }
              setReady(true);
              return;
            }
            if (data.cloudConfigured) {
              try {
                localStorage.removeItem(cacheKey);
              } catch {
                // ignore
              }
              setSharedTrip(null);
              setShareError(data.error || '找不到分享的旅程或連結已關閉');
              setReady(true);
              return;
            }
          } else if (res.status === 404) {
            try {
              localStorage.removeItem(cacheKey);
            } catch {
              // ignore
            }
            setSharedTrip(null);
            setShareError('找不到分享的旅程或連結已關閉');
            setReady(true);
            return;
          }
        } catch {
          // Offline or fallback below
        }
        if (hasCachedShare) return;
        const local = await loadTripsFromIdb();
        const found = local.find((t) => t.shareToken === shareTokenParam);
        if (found) {
          const visibleSections = found.sections.filter((s) => !s.hiddenOnShare);
          setSharedTrip({ ...found, sections: visibleSections });
          setActiveSectionKey(visibleSections[0]?.key || 'itinerary');
        } else {
          setShareError('找不到分享的旅程或連結已關閉');
        }
        setReady(true);
        return;
      }

      let local = await loadTripsFromIdb();
      const seededBefore = await getMetaFlag('seeded_v1');
      if (local.length === 0 && !seededBefore) {
        local = createSeedTrips();
        await saveTripsToIdb(local);
        await setMetaFlag('seeded_v1', true);
      }
      setTrips(local);
      if (local.length > 0) {
        const savedId = localStorage.getItem('tp_active_trip');
        const savedSec = localStorage.getItem('tp_active_section');
        const preferred =
          local.find((t) => t.id === savedId && !t.archived) ||
          local.find((t) => !t.archived) ||
          local[0];
        setActiveTripId(preferred.id);
        const hasSavedSec =
          savedSec &&
          (savedSec === '__comments__' || preferred.sections.some((s) => s.key === savedSec));
        setActiveSectionKey(hasSavedSec ? savedSec : preferred.sections[0]?.key || 'itinerary');
      }
      setReady(true);

      // Check auth & cloud availability in background
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
          const data = (await res.json()) as {
            authenticated: boolean;
            authRequired: boolean;
            cloudConfigured: boolean;
            googleEnabled?: boolean;
            passcodeEnabled?: boolean;
          };
          setCloudEnabled(Boolean(data.cloudConfigured));
          setAuthMethods({
            googleEnabled: Boolean(data.googleEnabled),
            passcodeEnabled: data.passcodeEnabled ?? true,
          });
          if (data.authRequired && !data.authenticated && navigator.onLine) {
            setAuthState('required');
          } else {
            setAuthState('ok');
            if (data.authenticated && data.cloudConfigured && navigator.onLine) {
              try {
                const hasPending = await getMetaFlag('pending_sync');
                if (hasPending && local.length > 0) {
                  setSyncStatus('syncing');
                  const pushRes = await fetch('/api/sync', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ trips: local }),
                  });
                  if (pushRes.ok) {
                    await setMetaFlag('pending_sync', false);
                    setSyncStatus('synced');
                  }
                } else {
                  const syncRes = await fetch('/api/sync');
                  if (syncRes.ok) {
                    const syncData = (await syncRes.json()) as {
                      cloudConfigured?: boolean;
                      trips?: Trip[];
                    };
                    if (syncData.cloudConfigured && Array.isArray(syncData.trips) && syncData.trips.length > 0) {
                      setTrips(syncData.trips);
                      await saveTripsToIdb(syncData.trips);
                      const savedId = localStorage.getItem('tp_active_trip');
                      const savedSec = localStorage.getItem('tp_active_section');
                      const preferred =
                        syncData.trips.find((t) => t.id === savedId && !t.archived) ||
                        syncData.trips.find((t) => !t.archived) ||
                        syncData.trips[0];
                      if (preferred) {
                        setActiveTripId(preferred.id);
                        const hasSavedSec =
                          savedSec &&
                          (savedSec === '__comments__' ||
                            preferred.sections.some((s) => s.key === savedSec));
                        setActiveSectionKey(
                          hasSavedSec ? savedSec : preferred.sections[0]?.key || 'itinerary',
                        );
                      }
                      setSyncStatus('synced');
                    }
                  }
                }
              } catch {
                // keep local cache on error
              }
            }
          }
        }
      } catch {
        // Offline or local Vite dev without /api
      }
    })();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    let baseHeight = Math.max(window.innerHeight, vv.height);
    const update = () => {
      baseHeight = Math.max(baseHeight, window.innerHeight, vv.height);
      const keyboardOpen = vv.height < baseHeight - 100;
      setVvHeight(keyboardOpen ? Math.round(vv.height) : null);
      if (keyboardOpen && vv.offsetTop > 0) {
        window.scrollTo(0, 0);
      }
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);

  useEffect(() => {
    if (!ready || !activeTripId) return;
    try {
      localStorage.setItem('tp_active_trip', activeTripId);
    } catch {
      // ignore
    }
  }, [ready, activeTripId]);

  useEffect(() => {
    if (!ready || !activeSectionKey) return;
    try {
      localStorage.setItem('tp_active_section', activeSectionKey);
    } catch {
      // ignore
    }
  }, [ready, activeSectionKey]);

  useEffect(() => {
    const onOnline = () => setSyncStatus('local');
    const onOffline = () => setSyncStatus('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const persistTrips = useCallback(async (nextTrips: Trip[]) => {
    setTrips(nextTrips);
    await saveTripsToIdb(nextTrips);
    await setMetaFlag('pending_sync', true);

    if (navigator.onLine && cloudEnabled) {
      try {
        setSyncStatus('syncing');
        const res = await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ trips: nextTrips }),
        });
        if (res.ok) {
          const data = (await res.json()) as { cloudConfigured?: boolean };
          if (data.cloudConfigured !== false) {
            await setMetaFlag('pending_sync', false);
            setSyncStatus('synced');
          } else {
            setSyncStatus('local');
          }
        } else {
          setSyncStatus('local');
        }
      } catch {
        setSyncStatus(navigator.onLine ? 'local' : 'offline');
      }
    }
  }, [cloudEnabled]);

  const activeTrip = trips.find((t) => t.id === activeTripId) || trips[0] || null;

  const previewTrip: Trip | null =
    !shareTokenParam && previewShare && activeTrip
      ? {
          ...activeTrip,
          sections: activeTrip.sections.filter((s) => !s.hiddenOnShare),
        }
      : null;

  const readOnlyTrip = shareTokenParam ? sharedTrip : previewTrip;

  // Load comments for sharedTrip or activeTrip (cloud /api/comments + localStorage fallback)
  useEffect(() => {
    const targetTrip = shareTokenParam ? sharedTrip : activeTrip;
    if (!targetTrip) {
      setComments([]);
      return;
    }

    const readLocalComments = (): TripComment[] => {
      try {
        const raw = localStorage.getItem('tp_local_comments');
        const all = raw ? (JSON.parse(raw) as TripComment[]) : [];
        return all.filter((c) => c.tripId === targetTrip.id);
      } catch {
        return [];
      }
    };

    let cancelled = false;
    const fetchComments = async () => {
      if (!navigator.onLine) {
        if (!cancelled) setComments(readLocalComments());
        return;
      }
      try {
        const query = shareTokenParam
          ? `token=${encodeURIComponent(shareTokenParam)}`
          : `tripId=${encodeURIComponent(targetTrip.id)}`;
        const res = await fetch(`/api/comments?${query}`);
        if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
          const data = (await res.json()) as {
            cloudConfigured?: boolean;
            comments?: TripComment[];
          };
          if (!cancelled && data.cloudConfigured) {
            setComments(data.comments || []);
            return;
          }
        }
      } catch {
        // Fallback to localStorage
      }
      if (!cancelled) setComments(readLocalComments());
    };

    fetchComments();
    const onFocus = () => fetchComments();
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
    };
  }, [shareTokenParam, sharedTrip?.id, activeTrip?.id, authState]);

  const handleAddComment = async (
    targetType: 'day' | 'entry' | 'section' | 'trip',
    targetId: string,
    author: string,
    text: string,
  ) => {
    const targetTrip = shareTokenParam ? sharedTrip : activeTrip;
    if (!targetTrip) return;

    if (cloudEnabled) {
      try {
        const res = await fetch('/api/comments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            shareTokenParam
              ? {
                  token: shareTokenParam,
                  targetType,
                  targetId,
                  author,
                  text,
                }
              : {
                  tripId: targetTrip.id,
                  targetType,
                  targetId,
                  author,
                  text,
                },
          ),
        });
        if (res.ok) {
          const data = (await res.json()) as { cloudConfigured?: boolean; comment?: TripComment };
          if (data.cloudConfigured && data.comment) {
            setComments((prev) => [...prev, data.comment!]);
            return;
          }
        }
      } catch {
        // fallback below
      }
    }

    const localComment: TripComment = {
      id: uid(),
      tripId: targetTrip.id,
      targetType,
      targetId,
      author,
      text,
      createdAt: new Date().toISOString(),
    };
    setComments((prev) => [...prev, localComment]);
    try {
      const raw = localStorage.getItem('tp_local_comments');
      const all = raw ? (JSON.parse(raw) as TripComment[]) : [];
      localStorage.setItem('tp_local_comments', JSON.stringify([...all, localComment]));
    } catch {
      // ignore
    }
  };

  const jumpToComment = (trip: Trip, comment: TripComment) => {
    if (comment.targetType === 'section') {
      setActiveSectionKey(comment.targetId);
      return;
    }
    if (comment.targetType === 'day') {
      setActiveSectionKey('itinerary');
      setJumpTarget({ dayId: comment.targetId, nonce: Date.now() });
      return;
    }
    if (comment.targetType === 'entry') {
      const parentDay = trip.days.find((d) =>
        d.entries.some((e) => e.id === comment.targetId),
      );
      setActiveSectionKey('itinerary');
      if (parentDay) {
        setJumpTarget({ dayId: parentDay.id, entryId: comment.targetId, nonce: Date.now() });
      }
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    try {
      const raw = localStorage.getItem('tp_local_comments');
      const all = raw ? (JSON.parse(raw) as TripComment[]) : [];
      localStorage.setItem(
        'tp_local_comments',
        JSON.stringify(all.filter((c) => c.id !== commentId)),
      );
    } catch {
      // ignore
    }
    if (cloudEnabled) {
      fetch(`/api/comments?id=${encodeURIComponent(commentId)}`, { method: 'DELETE' }).catch(
        () => {},
      );
    }
  };

  // Auto-fetch missing og:image thumbnails & titles once per entry when online
  useEffect(() => {
    if (!activeTrip || !navigator.onLine) return;
    const pending: Array<{ dayId: string; entryId: string; url: string }> = [];
    for (const d of activeTrip.days) {
      for (const e of d.entries) {
        const cacheKey = `${e.id}:${e.placeUrl}`;
        if (
          e.placeUrl &&
          (e.placeThumb === null || !e.placeName.trim()) &&
          /^https?:\/\//i.test(e.placeUrl) &&
          !fetchedOgKeysRef.current.has(cacheKey)
        ) {
          fetchedOgKeysRef.current.add(cacheKey);
          pending.push({ dayId: d.id, entryId: e.id, url: e.placeUrl });
        }
      }
    }
    if (pending.length === 0) return;

    let cancelled = false;
    (async () => {
      const updates = new Map<string, { imageUrl?: string; title?: string }>();
      await Promise.all(
        pending.slice(0, 8).map(async (item) => {
          try {
            const res = await fetch(`/api/og?url=${encodeURIComponent(item.url)}`);
            if (!res.ok) return;
            const data = (await res.json()) as {
              imageUrl?: string | null;
              title?: string | null;
            };
            if (data.imageUrl || data.title) {
              updates.set(item.entryId, {
                imageUrl: data.imageUrl || undefined,
                title: data.title || undefined,
              });
            }
          } catch {
            // ignore
          }
        }),
      );
      if (cancelled || updates.size === 0) return;
      setTrips((prev) => {
        const next = prev.map((t) =>
          t.id !== activeTrip.id
            ? t
            : {
                ...t,
                days: t.days.map((d) => ({
                  ...d,
                  entries: d.entries.map((e) => {
                    const u = updates.get(e.id);
                    if (!u) return e;
                    return {
                      ...e,
                      placeThumb: u.imageUrl ?? e.placeThumb,
                      placeName: !e.placeName.trim() && u.title ? u.title : e.placeName,
                    };
                  }),
                })),
              },
        );
        saveTripsToIdb(next);
        if (cloudEnabled && navigator.onLine) {
          fetch('/api/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ trips: next }),
          }).catch(() => {});
        }
        return next;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [activeTrip?.id]);
  const activeSection =
    activeTrip?.sections.find((s) => s.key === activeSectionKey) ||
    activeTrip?.sections[0] ||
    null;

  const updateActiveTrip = (updater: (trip: Trip) => Trip) => {
    if (!activeTrip) return;
    const updated = trips.map((t) =>
      t.id === activeTrip.id
        ? { ...updater(t), updatedAt: new Date().toISOString() }
        : t,
    );
    persistTrips(updated);
  };

  const handleSelectTrip = (tripId: string) => {
    setActiveTripId(tripId);
    try {
      localStorage.setItem('tp_active_trip', tripId);
    } catch {
      // ignore
    }
    const target = trips.find((t) => t.id === tripId);
    setActiveSectionKey(target?.sections[0]?.key || 'itinerary');
    setEditMode(false);
  };

  const handleCreateTrip = (title: string, datesLabel: string) => {
    const newTrip: Trip = {
      id: uid(),
      title,
      datesLabel,
      sortOrder: trips.length,
      updatedAt: new Date().toISOString(),
      sections: [
        { id: uid(), key: 'itinerary', type: 'itinerary', title: '行程', sortOrder: 0 },
        { id: uid(), key: 'todos', type: 'checklist', title: '待辦', sortOrder: 1 },
      ],
      checklistItems: [],
      days: [{ id: uid(), label: 'Day 1', title: '', sortOrder: 0, entries: [] }],
      notes: [],
      packingGroups: [],
    };
    const next = [...trips, newTrip];
    persistTrips(next);
    setActiveTripId(newTrip.id);
    setActiveSectionKey('itinerary');
    setEditMode(true);
  };

  const handleImportMarkdown = (content: string) => {
    const imported = parseAppleNotesMarkdown(content, trips.length);
    const next = [...trips, imported];
    persistTrips(next);
    void saveTripVersion(imported, 'import', '匯入 Markdown', cloudEnabled);
    setActiveTripId(imported.id);
    setActiveSectionKey(imported.sections[0]?.key || 'itinerary');
    setEditMode(false);
  };

  const handleToggleEditMode = () => {
    if (!editMode) {
      if (activeTrip) {
        const now = Date.now();
        const prev = editSessionRef.current;
        if (!prev || prev.tripId !== activeTrip.id || now - prev.lastAutoSaveAt > 3 * 60 * 1000) {
          void saveTripVersion(activeTrip, 'manual', '編輯前自動備份', cloudEnabled);
        }
        editSessionRef.current = {
          tripId: activeTrip.id,
          updatedAt: activeTrip.updatedAt,
          lastAutoSaveAt: now,
        };
      }
      setEditMode(true);
    } else {
      if (
        activeTrip &&
        editSessionRef.current &&
        editSessionRef.current.tripId === activeTrip.id &&
        editSessionRef.current.updatedAt !== activeTrip.updatedAt
      ) {
        void saveTripVersion(activeTrip, 'manual', '完成編輯', cloudEnabled);
        editSessionRef.current = {
          tripId: activeTrip.id,
          updatedAt: activeTrip.updatedAt,
          lastAutoSaveAt: Date.now(),
        };
      }
      setEditMode(false);
    }
  };

  const handleFetchOgThumb = async (dayId: string, entryId: string, url: string) => {
    try {
      const res = await fetch(`/api/og?url=${encodeURIComponent(url)}`);
      if (!res.ok) return;
      const data = (await res.json()) as { imageUrl?: string | null; title?: string | null };
      if (data.imageUrl || data.title) {
        updateActiveTrip((trip) => ({
          ...trip,
          days: trip.days.map((d) =>
            d.id !== dayId
              ? d
              : {
                  ...d,
                  entries: d.entries.map((e) =>
                    e.id === entryId
                      ? {
                          ...e,
                          placeThumb: data.imageUrl || e.placeThumb,
                          placeName:
                            !e.placeName.trim() && data.title ? data.title : e.placeName,
                        }
                      : e,
                  ),
                },
          ),
        }));
      }
    } catch {
      // Ignore network/offline errors; fallback to solid MapPin placeholder
    }
  };

  const pageCopySources: PageCopySource[] = (() => {
    if (!activeTrip) return [];
    const sources: PageCopySource[] = [];
    for (const t of trips) {
      if (t.id === activeTrip.id) continue;
      for (const sec of t.sections) {
        if (sec.type === 'itinerary') continue;
        const md = sectionToMarkdown(t, sec.key);
        if (md.trim()) {
          sources.push({
            id: `${t.id}:${sec.key}`,
            label: `${t.title} · ${sec.title}`,
            content: md,
          });
        }
      }
    }
    return sources;
  })();

  if (shareTokenParam || previewTrip) {
    if (shareTokenParam && !ready) return <div className="min-h-[100dvh] bg-[#f5f4f2]" />;
    if (!readOnlyTrip || (shareTokenParam && shareError)) {
      return (
        <div className="flex min-h-[100dvh] items-center justify-center bg-[#f5f4f2] p-6 text-center">
          <div className="shadow-embedded max-w-xs rounded-xl bg-white p-6">
            <h1 className="font-serif-display text-lg font-medium text-[#17161a]">無法開啟分享</h1>
            <p className="mt-2 text-xs text-[#6b6a72]">{shareError || '連結無效或已關閉'}</p>
          </div>
        </div>
      );
    }
    const sharedSection =
      readOnlyTrip.sections.find((s) => s.key === activeSectionKey) ||
      readOnlyTrip.sections[0] ||
      null;

    return (
      <div
        className={`flex h-[100dvh] flex-col overflow-hidden bg-[#f5f4f2] text-[#17161a] transition-shadow ${
          commentMode ? 'ring-2 ring-inset ring-[#8a2233]/70' : ''
        }`}
      >
        <header
          className={`shrink-0 border-b border-[#e3e1dd] px-3.5 pb-2 ${
            inLiff
              ? 'bg-gradient-to-b from-white to-[#f5f4f2] pt-2.5'
              : 'safe-top bg-[#f5f4f2]'
          }`}
        >
          <div className="mx-auto flex max-w-2xl items-end justify-between gap-2">
            <div className="min-w-0">
              <div className="mb-0.5 flex items-center gap-1.5">
                <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#8a2233]">
                  {readOnlyTrip.datesLabel || 'SHARED TRIP'}
                </span>
                <span title="唯讀分享" className="inline-flex items-center text-[#6b6a72]">
                  <Lock className="h-2.5 w-2.5" />
                </span>
              </div>
              <h1 className="font-serif-display truncate text-lg font-medium leading-tight text-[#17161a]">
                {readOnlyTrip.title}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {previewTrip && (
                <button
                  type="button"
                  onClick={() => {
                    setPreviewShare(false);
                    setCommentMode(false);
                  }}
                  className="shadow-embedded flex h-8 items-center rounded-lg bg-[#17161a] px-2.5 text-xs font-medium text-white"
                >
                  退出預覽
                </button>
              )}
              <button
                type="button"
                onClick={() => setCommentMode((v) => !v)}
                className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-all ${
                  commentMode
                    ? 'bg-[#8a2233] text-white'
                    : 'shadow-embedded border border-[#8a2233]/35 bg-white text-[#8a2233]'
                }`}
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                {commentMode ? '結束留言' : '留言'}
              </button>
            </div>
          </div>
        </header>

        <SectionTabs
          sections={readOnlyTrip.sections}
          activeKey={activeSectionKey === '__comments__' ? '__comments__' : sharedSection?.key || ''}
          editMode={false}
          showCommentsTab={true}
          commentsCount={comments.length}
          onSelect={(key) => setActiveSectionKey(key)}
          onAddSection={() => {}}
          onRenameSection={() => {}}
          onDeleteSection={() => {}}
          onReorderSections={() => {}}
        />

        <main
          {...makeTabSwipeHandlers(
            readOnlyTrip.sections,
            activeSectionKey === '__comments__' ? '__comments__' : sharedSection?.key || '',
            activeSectionKey !== '__comments__' && sharedSection?.type === 'itinerary',
          )}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          {activeSectionKey === '__comments__' ? (
            <CommentsBoardView
              trip={readOnlyTrip}
              comments={comments}
              canDeleteComments={false}
              onJumpToComment={(c) => jumpToComment(readOnlyTrip, c)}
              onAddComment={handleAddComment}
            />
          ) : sharedSection?.type === 'itinerary' ? (
            <ItineraryView
              days={readOnlyTrip.days}
              editMode={false}
              comments={comments}
              showComments={true}
              commentMode={commentMode}
              canComment={true}
              jumpTarget={jumpTarget}
              onUpdateDays={() => {}}
              onFetchOgThumb={() => {}}
              onAddComment={handleAddComment}
              onSwipePrevTab={() => stepSectionTab(readOnlyTrip.sections, sharedSection?.key || '', -1)}
              onSwipeNextTab={() => stepSectionTab(readOnlyTrip.sections, sharedSection?.key || '', 1)}
            />
          ) : (
            sharedSection && (
              <PageEditorView
                sectionKey={sharedSection.key}
                content={sectionToMarkdown(readOnlyTrip, sharedSection.key)}
                editMode={false}
                readOnly={true}
                comments={comments}
                showComments={true}
                commentMode={commentMode}
                canComment={true}
                onChangeContent={() => {}}
                onAddComment={handleAddComment}
              />
            )
          )}
        </main>
      </div>
    );
  }

  if (authState === 'required') {
    return (
      <AuthGate
        googleEnabled={authMethods.googleEnabled}
        passcodeEnabled={authMethods.passcodeEnabled}
        onAuthenticated={async () => {
          setAuthState('ok');
          if (cloudEnabled && navigator.onLine) {
            try {
              const syncRes = await fetch('/api/sync');
              if (syncRes.ok) {
                const syncData = (await syncRes.json()) as {
                  cloudConfigured?: boolean;
                  trips?: Trip[];
                };
                if (syncData.cloudConfigured && Array.isArray(syncData.trips) && syncData.trips.length > 0) {
                  setTrips(syncData.trips);
                  await saveTripsToIdb(syncData.trips);
                  const preferred = syncData.trips.find((t) => !t.archived) || syncData.trips[0];
                  if (preferred) {
                    setActiveTripId(preferred.id);
                    setActiveSectionKey(preferred.sections[0]?.key || 'itinerary');
                  }
                  setSyncStatus('synced');
                }
              }
            } catch {
              // ignore
            }
          }
        }}
      />
    );
  }

  if (!ready) {
    return <div className="min-h-[100dvh] bg-[#f5f4f2]" />;
  }

  return (
    <div
      style={vvHeight ? { height: `${vvHeight}px` } : undefined}
      className={`flex h-[100dvh] flex-col overflow-hidden bg-[#f5f4f2] text-[#17161a] transition-shadow ${
        editMode ? 'ring-2 ring-inset ring-[#8a2233]/70' : ''
      }`}
    >
      <Header
        trips={trips}
        activeTrip={activeTrip}
        editMode={editMode}
        showComments={showComments}
        syncStatus={syncStatus}
        onSelectTrip={handleSelectTrip}
        onToggleEditMode={handleToggleEditMode}
        onToggleShowComments={toggleShowComments}
        onCreateTrip={handleCreateTrip}
        onUpdateTripMeta={(title, datesLabel) =>
          updateActiveTrip((t) => ({ ...t, title, datesLabel }))
        }
        onArchiveTrip={(tripId, archived) => {
          const next = trips.map((t) =>
            t.id === tripId
              ? { ...t, archived, updatedAt: new Date().toISOString() }
              : t,
          );
          persistTrips(next);
          if (archived && activeTrip?.id === tripId) {
            const nextActive = next.find((t) => !t.archived) || next[0] || null;
            setActiveTripId(nextActive?.id || '');
            setActiveSectionKey(nextActive?.sections[0]?.key || 'itinerary');
          }
          setEditMode(false);
        }}
        onUpdateShareToken={(tripId, shareToken) => {
          const next = trips.map((t) =>
            t.id === tripId ? { ...t, shareToken, updatedAt: new Date().toISOString() } : t,
          );
          persistTrips(next);
        }}
        onPreviewShare={() => {
          setEditMode(false);
          setPreviewShare(true);
        }}
        onOpenHistory={() => setHistoryOpen(true)}
        onDeleteTrip={(tripId) => {
          const targetId = tripId || activeTrip?.id;
          if (!targetId) return;
          const remaining = trips.filter((t) => t.id !== targetId);
          persistTrips(remaining);
          if (activeTrip?.id === targetId) {
            const nextActive = remaining.find((t) => !t.archived) || remaining[0] || null;
            setActiveTripId(nextActive?.id || '');
            setActiveSectionKey(nextActive?.sections[0]?.key || 'itinerary');
          }
          setEditMode(false);
        }}
        onImportMarkdown={handleImportMarkdown}
        onRestoreBackup={(restored) => {
          persistTrips(restored);
          const nextActive = restored.find((t) => !t.archived) || restored[0];
          if (nextActive) {
            setActiveTripId(nextActive.id);
            setActiveSectionKey(nextActive.sections[0]?.key || 'itinerary');
          }
        }}
        onResetSeeds={() => {
          const seeds = createSeedTrips();
          persistTrips(seeds);
          setActiveTripId(seeds[0].id);
          setActiveSectionKey(seeds[0].sections[0]?.key || 'itinerary');
        }}
      />

      {activeTrip ? (
        <>
          <SectionTabs
            sections={activeTrip.sections}
            activeKey={activeSectionKey === '__comments__' ? '__comments__' : activeSection?.key || ''}
            editMode={editMode}
            copySources={pageCopySources}
            showCommentsTab={true}
            commentsCount={comments.length}
            onSelect={(key) => setActiveSectionKey(key)}
            onAddSection={(title, type: SectionType, initialContent?: string) => {
              const key = `${type}-${Date.now()}`;
              const cleanHtml = initialContent
                ? markdownToTiptapHtml(initialContent).replace(
                    /data-checked="true"/g,
                    'data-checked="false"',
                  )
                : '';
              updateActiveTrip((trip) => ({
                ...trip,
                sections: [
                  ...trip.sections,
                  { id: uid(), key, type, title, sortOrder: trip.sections.length },
                ],
                notes: cleanHtml.trim()
                  ? [
                      ...trip.notes,
                      {
                        id: uid(),
                        sectionKey: key,
                        text: cleanHtml,
                        highlight: 'none' as const,
                        sortOrder: 0,
                      },
                    ]
                  : trip.notes,
              }));
              setActiveSectionKey(key);
            }}
            onRenameSection={(key, title) =>
              updateActiveTrip((trip) => ({
                ...trip,
                sections: trip.sections.map((s) => (s.key === key ? { ...s, title } : s)),
              }))
            }
            onDeleteSection={(key) => {
              const target = activeTrip.sections.find((s) => s.key === key);
              if (target?.type === 'itinerary') return;
              const nextSections = activeTrip.sections.filter((s) => s.key !== key);
              updateActiveTrip((trip) => ({
                ...trip,
                sections: nextSections,
              }));
              setActiveSectionKey(nextSections[0]?.key || '');
            }}
            onReorderSections={(nextSections) =>
              updateActiveTrip((trip) => ({
                ...trip,
                sections: nextSections,
              }))
            }
            onToggleShareVisibility={(key) =>
              updateActiveTrip((trip) => ({
                ...trip,
                sections: trip.sections.map((s) =>
                  s.key === key ? { ...s, hiddenOnShare: !s.hiddenOnShare } : s,
                ),
              }))
            }
          />

          <main
            {...makeTabSwipeHandlers(
              activeTrip.sections,
              activeSectionKey === '__comments__' ? '__comments__' : activeSection?.key || '',
              editMode || (activeSectionKey !== '__comments__' && activeSection?.type === 'itinerary'),
            )}
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            {activeSectionKey === '__comments__' ? (
              <CommentsBoardView
                trip={activeTrip}
                comments={comments}
                canDeleteComments={true}
                onJumpToComment={(c) => jumpToComment(activeTrip, c)}
                onAddComment={handleAddComment}
                onDeleteComment={handleDeleteComment}
              />
            ) : activeSection?.type === 'itinerary' ? (
              <ItineraryView
                days={activeTrip.days}
                editMode={editMode}
                comments={comments}
                showComments={showComments}
                canComment={!editMode}
                canDeleteComments={true}
                jumpTarget={jumpTarget}
                onUpdateDays={(days) => updateActiveTrip((trip) => ({ ...trip, days }))}
                onFetchOgThumb={handleFetchOgThumb}
                onAddComment={handleAddComment}
                onDeleteComment={handleDeleteComment}
                onSwipePrevTab={() => stepSectionTab(activeTrip.sections, activeSection?.key || '', -1)}
                onSwipeNextTab={() => stepSectionTab(activeTrip.sections, activeSection?.key || '', 1)}
              />
            ) : (
              activeSection && (
                <PageEditorView
                  sectionKey={activeSection.key}
                  content={sectionToMarkdown(activeTrip, activeSection.key)}
                  editMode={editMode}
                  copySources={pageCopySources}
                  comments={comments}
                  showComments={showComments}
                  canComment={!editMode}
                  canDeleteComments={true}
                  onAddComment={handleAddComment}
                  onDeleteComment={handleDeleteComment}
                  onChangeContent={(nextContent) =>
                    updateActiveTrip((trip) => {
                      const remainingChecklist = trip.checklistItems.filter(
                        (c) => c.sectionKey !== activeSection.key,
                      );
                      const remainingNotes = trip.notes.filter(
                        (n) => (n.sectionKey || 'notes') !== activeSection.key,
                      );
                      const nextNotes = nextContent.trim()
                        ? [
                            ...remainingNotes,
                            {
                              id: uid(),
                              sectionKey: activeSection.key,
                              text: nextContent,
                              highlight: 'none' as const,
                              sortOrder: 0,
                            },
                          ]
                        : remainingNotes;
                      return {
                        ...trip,
                        checklistItems: remainingChecklist,
                        notes: nextNotes,
                        packingGroups:
                          activeSection.key === 'packing' ? [] : trip.packingGroups,
                      };
                    })
                  }
                />
              )
            )}
          </main>
        </>
      ) : (
        <div className="mx-auto max-w-md px-6 py-20 text-center">
          <h2 className="font-serif-display text-2xl font-medium text-[#17161a]">尚無旅程</h2>
          <p className="mt-2 text-sm text-[#6b6a72]">
            點選上方下拉選單可新增旅程、匯入備忘錄 Markdown，或載入範例旅程。
          </p>
        </div>
      )}

      <VersionHistoryModal
        open={historyOpen}
        trip={activeTrip}
        cloudEnabled={cloudEnabled}
        onClose={() => setHistoryOpen(false)}
        onRestored={(restoredTrip) => {
          const stamped: Trip = {
            ...restoredTrip,
            updatedAt: new Date().toISOString(),
          };
          const next = trips.map((t) => (t.id === stamped.id ? stamped : t));
          persistTrips(next);
          setActiveSectionKey(stamped.sections[0]?.key || 'itinerary');
          setEditMode(false);
        }}
      />
    </div>
  );
}

export default App;

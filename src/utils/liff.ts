/// <reference types="vite/client" />

declare global {
  interface Window {
    liff?: {
      init: (config: { liffId: string }) => Promise<void>;
      isInClient: () => boolean;
      isLoggedIn: () => boolean;
      getProfile: () => Promise<{ displayName?: string }>;
    };
  }
}

export const LIFF_ID = (import.meta.env.VITE_LIFF_ID as string | undefined)?.trim() || '';

export function isLiffBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.has('liff.state')) return true;
  if (window.liff?.isInClient?.()) return true;
  return /\bLine\//i.test(window.navigator.userAgent);
}

export function getShareTokenFromLocation(): string {
  const params = new URLSearchParams(window.location.search);
  const direct = params.get('share')?.trim();
  if (direct) return direct;

  const liffState = params.get('liff.state')?.trim();
  if (liffState) {
    const normalized = liffState.startsWith('?') ? liffState.slice(1) : liffState;
    const stateParams = new URLSearchParams(normalized);
    const fromState = stateParams.get('share')?.trim();
    if (fromState) return fromState;
  }
  return '';
}

export function getShareUrl(token: string): string {
  if (LIFF_ID) {
    return `https://liff.line.me/${LIFF_ID}?share=${encodeURIComponent(token)}`;
  }
  return `${window.location.origin}/?share=${encodeURIComponent(token)}`;
}

function loadLiffSdk(): Promise<void> {
  if (window.liff) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-liff-sdk="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('LIFF SDK load failed')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://static.line-scdn.net/liff/edge/2/sdk.js';
    script.async = true;
    script.dataset.liffSdk = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('LIFF SDK load failed'));
    document.head.appendChild(script);
  });
}

export async function initLiffAndGetDisplayName(): Promise<string | null> {
  if (!LIFF_ID || !navigator.onLine) return null;
  try {
    await loadLiffSdk();
    if (!window.liff) return null;
    await window.liff.init({ liffId: LIFF_ID });
    if (window.liff.isLoggedIn()) {
      const profile = await window.liff.getProfile();
      return profile.displayName?.trim() || null;
    }
  } catch {
    // Non-LIFF browser or offline: silently ignore
  }
  return null;
}

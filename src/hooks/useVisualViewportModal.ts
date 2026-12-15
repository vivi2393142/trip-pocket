import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent } from 'react';

interface VisualViewportBox {
  top: number;
  height: number;
}

/**
 * Keeps fixed modals/bottom-sheets above the iOS virtual keyboard and
 * floating form-accessory bar (~60px) when an input inside is focused.
 */
export function useVisualViewportModal(open: boolean): {
  keyboardOpen: boolean;
  overlayStyle: CSSProperties | undefined;
  fullScreenStyle: CSSProperties | undefined;
  sheetStyle: CSSProperties | undefined;
  onFocusCapture: (e: FocusEvent<HTMLElement>) => void;
} {
  const baseViewportHeightRef = useRef<number>(0);
  const [vvBox, setVvBox] = useState<VisualViewportBox | null>(null);

  useEffect(() => {
    if (!open || typeof window === 'undefined' || !window.visualViewport) {
      setVvBox(null);
      return;
    }

    const vv = window.visualViewport;
    baseViewportHeightRef.current = Math.max(
      baseViewportHeightRef.current,
      window.innerHeight,
      vv.height,
    );

    const update = () => {
      baseViewportHeightRef.current = Math.max(
        baseViewportHeightRef.current,
        window.innerHeight,
        vv.height,
      );
      const isKeyboardOpen = vv.height < baseViewportHeightRef.current - 100;
      setVvBox(
        isKeyboardOpen
          ? { top: Math.round(vv.offsetTop), height: Math.round(vv.height) }
          : null,
      );
    };

    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [open]);

  const overlayStyle: CSSProperties | undefined = vvBox
    ? {
        top: `${vvBox.top}px`,
        height: `${vvBox.height}px`,
        bottom: 'auto',
        paddingBottom: '64px',
      }
    : undefined;

  const fullScreenStyle: CSSProperties | undefined = vvBox
    ? {
        top: `${vvBox.top}px`,
        height: `${vvBox.height}px`,
        bottom: 'auto',
      }
    : undefined;

  const sheetStyle: CSSProperties | undefined = vvBox
    ? {
        maxHeight: `${Math.max(200, vvBox.height - 76)}px`,
      }
    : undefined;

  const onFocusCapture = (e: FocusEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target || target.isContentEditable) return;
    window.setTimeout(() => {
      target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 150);
  };

  return {
    keyboardOpen: Boolean(vvBox),
    overlayStyle,
    fullScreenStyle,
    sheetStyle,
    onFocusCapture,
  };
}

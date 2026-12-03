/**
 * Anchored native popovers (HTML `popover` attribute). The browser provides top-layer rendering (never clipped by
 * scrolling tables), light dismiss and Escape handling; this hook only positions the popover next to its anchor and
 * reports the open state for aria-expanded.
 */
import { useCallback, useEffect, useRef, useState, type RefObject, type ToggleEvent } from 'react';

export type Placement = 'below-start' | 'below-end';

export function positionPopover(pop: HTMLElement, anchor: HTMLElement, placement: Placement): void {
  const r = anchor.getBoundingClientRect();
  const margin = 8;
  const pw = pop.offsetWidth;
  const ph = pop.offsetHeight;
  let left = placement === 'below-end' ? r.right - pw : r.left;
  left = Math.max(margin, Math.min(left, window.innerWidth - pw - margin));
  let top = r.bottom + 6;
  if (top + ph > window.innerHeight - margin && r.top - 6 - ph > margin) top = r.top - 6 - ph;
  pop.style.left = `${Math.round(left)}px`;
  pop.style.top = `${Math.round(top)}px`;
}

export function useAnchoredPopover(
  anchorRef: RefObject<HTMLElement | null>,
  popRef: RefObject<HTMLElement | null>,
  placement: Placement = 'below-start',
) {
  const [open, setOpen] = useState(false);
  const placementRef = useRef(placement);
  placementRef.current = placement;

  const reposition = useCallback(() => {
    const pop = popRef.current;
    const anchor = anchorRef.current;
    if (pop && anchor) positionPopover(pop, anchor, placementRef.current);
  }, [anchorRef, popRef]);

  useEffect(() => {
    if (!open) return;
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [open, reposition]);

  const onBeforeToggle = useCallback(
    (e: ToggleEvent<HTMLElement>) => {
      if (e.newState === 'open') {
        const pop = popRef.current;
        const anchor = anchorRef.current;
        if (pop && anchor) {
          const r = anchor.getBoundingClientRect();
          pop.style.left = `${Math.round(r.left)}px`;
          pop.style.top = `${Math.round(r.bottom + 6)}px`;
        }
      }
    },
    [anchorRef, popRef],
  );

  const onToggle = useCallback(
    (e: ToggleEvent<HTMLElement>) => {
      const isOpen = e.newState === 'open';
      setOpen(isOpen);
      if (isOpen) reposition();
    },
    [reposition],
  );

  const close = useCallback(() => {
    try {
      popRef.current?.hidePopover();
    } catch {
      // already closed
    }
  }, [popRef]);

  return { open, onBeforeToggle, onToggle, close };
}

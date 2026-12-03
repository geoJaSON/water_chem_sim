import { useId, useRef, useState, type KeyboardEvent, type ToggleEvent } from 'react';
import { useAnchoredPopover } from '../components/popover';
import type { Cell } from '../lib/csv';
import { describeError } from '../lib/errors';
import { downloadCsv, downloadPng, downloadSvg, type ChartExportSpec } from './export';

/** "Export" menu used by every chart: SVG, PNG (2×) and the chart's data as CSV. */
export function ExportMenu({
  name,
  getSpec,
  getCsv,
}: {
  /** base file name (a timestamp and extension are appended) */
  name: string;
  getSpec: () => ChartExportSpec | null;
  getCsv?: () => Cell[][];
}) {
  const popId = `export-${useId().replace(/[^\w-]/g, '')}`;
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const { open, onBeforeToggle, onToggle, close } = useAnchoredPopover(btnRef, popRef, 'below-end');
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => void | Promise<void>) => {
    setStatus(null);
    setBusy(true);
    try {
      await fn();
      close();
      btnRef.current?.focus();
    } catch (e) {
      setStatus(describeError(e));
    } finally {
      setBusy(false);
    }
  };

  const requireSpec = (): ChartExportSpec => {
    const spec = getSpec();
    if (!spec) throw new Error('The chart is not ready to export yet.');
    return spec;
  };

  const handleToggle = (e: ToggleEvent<HTMLElement>) => {
    onToggle(e);
    if (e.newState === 'open') {
      setStatus(null);
      popRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = Array.from(popRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
    const idx = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === 'ArrowDown' ? (idx + 1) % items.length : (idx - 1 + items.length) % items.length;
    items[next]?.focus();
    e.preventDefault();
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="btn btn--small"
        popoverTarget={popId}
        aria-expanded={open}
        aria-controls={popId}
        aria-haspopup="true"
      >
        Export
      </button>
      <div
        ref={popRef}
        id={popId}
        popover="auto"
        className="popover menu"
        onBeforeToggle={onBeforeToggle}
        onToggle={handleToggle}
        onKeyDown={onKeyDown}
      >
        <button type="button" className="menu__item" disabled={busy} onClick={() => run(() => downloadSvg(requireSpec(), name))}>
          SVG image
        </button>
        <button
          type="button"
          className="menu__item"
          disabled={busy}
          onClick={() => run(() => downloadPng(requireSpec(), name, 2))}
        >
          PNG image (2×)
        </button>
        {getCsv ? (
          <button type="button" className="menu__item" disabled={busy} onClick={() => run(() => downloadCsv(getCsv(), name))}>
            Data as CSV
          </button>
        ) : null}
        {status ? (
          <p className="menu__status" role="alert">
            Export failed: {status}
          </p>
        ) : null}
      </div>
    </>
  );
}

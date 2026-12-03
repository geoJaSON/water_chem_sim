/**
 * Process palette: category filter (from the registry categories plus physical operations), the cards of the
 * selected category, and the switch for the preview vectors drawn on the diagram.
 */
import { useId } from 'react';
import type { LabAction, LabContext, LabStep, Preview } from './logic/lab';
import { cardAction, PALETTE_CATEGORIES, type CardDef, type CardSettings, type Parsed } from './logic/palette';
import type { CategoryFilter } from './logic/scenario';
import { ProcessCard } from './ProcessCard';

export interface CardView {
  def: CardDef;
  action: Parsed<LabAction>;
  preview: Preview | null;
}

interface Props {
  category: CategoryFilter;
  setCategory: (c: CategoryFilter) => void;
  showVectors: boolean;
  setShowVectors: (v: boolean) => void;
  cards: CardView[];
  settings: Record<string, CardSettings>;
  updateCard: (id: string, patch: Partial<CardSettings>) => void;
  current: LabStep;
  ctx: LabContext;
  scaleLabel: string;
  onApply: (a: LabAction) => void;
  highlight: string | null;
  setHighlight: (id: string | null) => void;
}

export function Palette({
  category,
  setCategory,
  showVectors,
  setShowVectors,
  cards,
  settings,
  updateCard,
  current,
  ctx,
  scaleLabel,
  onApply,
  highlight,
  setHighlight,
}: Props) {
  const id = useId().replace(/[^\w-]/g, '');
  const filters: { id: CategoryFilter; label: string }[] = [{ id: 'all', label: 'All' }, ...PALETTE_CATEGORIES];
  return (
    <section className="pl-panel" aria-labelledby={`${id}-h`}>
      <h3 id={`${id}-h`} className="pl-panel__title">
        Processes
      </h3>
      <div className="pl-chips" role="group" aria-label="Process category">
        {filters.map((f) => (
          <button key={f.id} type="button" className="pl-chip" aria-pressed={category === f.id} onClick={() => setCategory(f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      <label className="check">
        <input type="checkbox" checked={showVectors} onChange={(e) => setShowVectors(e.target.checked)} />
        <span>Show these processes as preview vectors on the diagram (at the extents set below)</span>
      </label>
      <div className="pl-cards">
        {cards.map((c) => (
          <ProcessCard
            key={c.def.id}
            def={c.def}
            settings={settings[c.def.id]}
            update={(patch) => updateCard(c.def.id, patch)}
            action={c.action}
            preview={c.preview}
            current={current}
            ctx={ctx}
            scaleLabel={scaleLabel}
            onApply={onApply}
            buildLive={() => cardAction(c.def, settings[c.def.id], ctx)}
            highlighted={highlight === c.def.id}
            onHighlight={(on) => setHighlight(on ? c.def.id : null)}
          />
        ))}
      </div>
    </section>
  );
}

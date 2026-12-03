/**
 * Lab bench: starting water and process palette on the left; readouts of the current water, the TA–DIC diagram and
 * the ledger on the right. Previews are computed for the cards in view only (from a deferred copy of the card
 * settings, so typing stays responsive).
 */
import { useDeferredValue, useMemo, useState } from 'react';
import type { EngineOptions } from '../../../engine';
import { Callout } from '../../components';
import { GLOSSARY } from '../../glossary';
import { PH_SCALE_LABEL } from '../../settings/optionInfo';
import { LabDiagram } from './LabDiagram';
import { LedgerPanel } from './LedgerPanel';
import type { EquilibriumInfo, ExportMeta, LabAction, LabContext, LabRun, LabStep } from './logic/lab';
import { previewAction } from './logic/lab';
import { CARD_DEFS, cardAction, type CardSettings } from './logic/palette';
import type { CategoryFilter } from './logic/scenario';
import type { AtmosphereForm, Parsed, ResolvedAtmosphere, WaterBuildResult, WaterForm } from './logic/water';
import { Palette, type CardView } from './Palette';
import { f1, f3, Readout, TERMS } from './parts';
import { StartWater } from './StartWater';

interface Props {
  options: EngineOptions;
  start: WaterForm;
  setStart: (u: (f: WaterForm) => WaterForm) => void;
  atmForm: AtmosphereForm;
  setAtmForm: (u: (a: AtmosphereForm) => AtmosphereForm) => void;
  built: WaterBuildResult;
  atmosphere: Parsed<ResolvedAtmosphere>;
  ctx: LabContext | null;
  run: LabRun | null;
  runError: string | null;
  current: LabStep | null;
  eq: EquilibriumInfo | null;
  cards: Record<string, CardSettings>;
  updateCard: (id: string, patch: Partial<CardSettings>) => void;
  category: CategoryFilter;
  setCategory: (c: CategoryFilter) => void;
  showVectors: boolean;
  setShowVectors: (v: boolean) => void;
  actionCount: number;
  canRedo: boolean;
  onApply: (a: LabAction) => void;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onRemoveFailed: (i: number) => void;
  applyConstants: (id: string) => void;
  openSettings: () => void;
  exportMeta: ExportMeta;
}

export function BenchView(p: Props) {
  const { options, ctx, run, current, eq } = p;
  const [highlight, setHighlight] = useState<string | null>(null);
  const deferredCards = useDeferredValue(p.cards);
  const scaleLabel = PH_SCALE_LABEL[options.pHScale];

  const visible = useMemo(() => CARD_DEFS.filter((d) => p.category === 'all' || d.category === p.category), [p.category]);

  const cardViews: CardView[] = useMemo(() => {
    if (!ctx || !current) return [];
    return visible.map((def) => {
      const action = cardAction(def, deferredCards[def.id], ctx);
      const preview = action.ok ? previewAction(current, action.value, ctx, eq) : null;
      return { def, action, preview };
    });
  }, [visible, deferredCards, ctx, current, eq]);

  const chem = current?.chem ?? null;

  return (
    <div className="pl-bench">
      <aside className="pl-bench__aside" aria-label="Starting water and processes">
        <StartWater
          form={p.start}
          setForm={p.setStart}
          atmForm={p.atmForm}
          setAtmForm={p.setAtmForm}
          built={p.built}
          atmosphere={p.atmosphere}
          options={options}
          applyConstants={p.applyConstants}
          openSettings={p.openSettings}
          startChem={run?.steps[0]?.chem ?? null}
          stepCount={p.actionCount}
        />
        {ctx && current ? (
          <Palette
            category={p.category}
            setCategory={p.setCategory}
            showVectors={p.showVectors}
            setShowVectors={p.setShowVectors}
            cards={cardViews}
            settings={p.cards}
            updateCard={p.updateCard}
            current={current}
            ctx={ctx}
            scaleLabel={scaleLabel}
            onApply={p.onApply}
            highlight={highlight}
            setHighlight={setHighlight}
          />
        ) : null}
      </aside>

      <div className="pl-bench__main">
        {p.runError ? (
          <Callout tone="error" title="The lab cannot start from this water">
            {p.runError}
          </Callout>
        ) : !current || !run ? (
          <Callout tone="info" title="Fix the starting water or the atmosphere to begin" />
        ) : (
          <>
            <div className="pl-readouts" role="group" aria-label="Current water">
              <Readout label={`pH, ${scaleLabel}`} value={chem ? chem.pH.toFixed(4) : '—'} />
              <Readout
                label="pCO₂"
                unit="µatm"
                value={chem ? f1(chem.pCO2) : '—'}
                sub={eq ? `air ${f1(eq.pCO2Air)} µatm` : undefined}
              />
              <Readout label="Ω calcite" value={chem ? f3(chem.omegaCalcite) : '—'} />
              <Readout label="Ω aragonite" value={chem ? f3(chem.omegaAragonite) : '—'} />
              <Readout
                label="ψ at air equilibrium"
                unit="mol/mol"
                value={eq ? eq.psiEq.toFixed(3) : '—'}
                sub={eq ? `β ${eq.betaEq.toFixed(4)}, s = 1/β ${eq.sEq.toFixed(3)}` : undefined}
                explain={GLOSSARY.psi}
              />
              <Readout
                label="If equilibrated now"
                unit="µmol/kg"
                value={eq ? f1(Math.abs(eq.potentialUptake)) : '—'}
                sub={
                  eq
                    ? Math.abs(eq.potentialUptake) < 0.05
                      ? 'at equilibrium with the air'
                      : eq.potentialUptake > 0
                        ? 'would be taken up from the air'
                        : 'would be released to the air'
                    : undefined
                }
                explain={TERMS.committed}
              />
            </div>
            <LabDiagram
              run={run}
              current={current}
              eq={eq}
              options={options}
              cards={cardViews}
              settings={p.cards}
              showVectors={p.showVectors}
              highlight={highlight}
            />
            <LedgerPanel
              run={run}
              actionCount={p.actionCount}
              canRedo={p.canRedo}
              onUndo={p.onUndo}
              onRedo={p.onRedo}
              onReset={p.onReset}
              onRemoveFailed={p.onRemoveFailed}
              exportMeta={p.exportMeta}
              scaleLabel={scaleLabel}
            />
          </>
        )}
      </div>
    </div>
  );
}

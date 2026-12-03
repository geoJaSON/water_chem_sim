/** Section 8: glossary (module-local entries plus the shared app definitions, read-only). */
import { memo, useMemo } from 'react';
import { GLOSSARY, type GlossaryEntry } from '../../glossary';
import { Section } from './common';
import { SCI_GLOSSARY } from './glossary';
import type { ScienceInputs } from './inputs';
import { matchesQuery } from './search';

type SetInput = <K extends keyof ScienceInputs>(k: K, v: ScienceInputs[K]) => void;

function GlossarySectionImpl({ inputs, setInput }: { inputs: ScienceInputs; setInput: SetInput }) {
  const entries = useMemo(() => {
    const local = Object.values(SCI_GLOSSARY).map((e) => ({ ...e, shared: false }));
    const shared = (Object.values(GLOSSARY) as GlossaryEntry[]).map((e) => ({ ...e, shared: true }));
    return [...local, ...shared].sort((a, b) => a.term.localeCompare(b.term));
  }, []);
  const shown = entries.filter((e) => matchesQuery(inputs.glossaryQuery, [e.term, e.definition, e.reference]));
  return (
    <Section
      id="sci-glossary"
      number="8"
      title="Glossary"
      lede="Definitions used in this tab, with their primary reference. Entries marked “app” are the shared definitions behind the ? buttons elsewhere in the app."
    >
      <div className="sci-filters" role="search" aria-label="Filter the glossary">
        <label className="field sci-filters__search">
          <span className="field__label">Search</span>
          <input
            className="field__input"
            type="search"
            value={inputs.glossaryQuery}
            placeholder="term or word in the definition"
            onChange={(e) => setInput('glossaryQuery', e.target.value)}
          />
        </label>
        <p className="sci-filters__count" role="status">
          {shown.length} of {entries.length} terms
        </p>
      </div>
      <dl className="sci-glossary">
        {shown.map((e) => (
          <div key={`${e.shared ? 'app' : 'sci'}-${e.term}`} className="sci-glossary__item">
            <dt>
              {e.term}
              {e.shared ? <span className="sci-flag sci-flag--app">app</span> : null}
            </dt>
            <dd>
              {e.definition}
              <span className="sci-glossary__ref">{e.reference}</span>
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

/** Memoised: re-renders only when its own inputs or the live facts change. */
export const GlossarySection = memo(GlossarySectionImpl);

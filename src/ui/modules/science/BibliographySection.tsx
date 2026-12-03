/** Section 7: bibliography (corpus with page conventions, team documents, and the primary literature behind the code). */
import { memo, useMemo } from 'react';
import { downloadText, fileStamp } from '../../lib/download';
import { Section } from './common';
import { BIB_GROUP_LABEL, buildBibliography, filterBibliography, type BibEntry, type BibGroup } from './bibliography';
import type { ScienceInputs } from './inputs';

type SetInput = <K extends keyof ScienceInputs>(k: K, v: ScienceInputs[K]) => void;

const ORDER: BibGroup[] = ['corpus', 'team', 'constants', 'methods', 'gas', 'biogeochemistry'];

function toPlainText(entries: BibEntry[]): string {
  const lines: string[] = ['Water Chemistry Simulator — bibliography', ''];
  for (const g of ORDER) {
    const list = entries.filter((e) => e.group === g);
    if (!list.length) continue;
    lines.push(BIB_GROUP_LABEL[g], '');
    for (const e of list) {
      lines.push(`[${e.key}] ${e.citation}${e.doi ? ` https://doi.org/${e.doi}` : ''}`);
      if (e.pages) lines.push(`    pages cited as: ${e.pages}`);
      if (e.usedFor) lines.push(`    used for: ${e.usedFor}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function BibliographySectionImpl({ inputs, setInput }: { inputs: ScienceInputs; setInput: SetInput }) {
  const all = useMemo(() => buildBibliography(), []);
  const shown = useMemo(() => filterBibliography(all, inputs.bibQuery), [all, inputs.bibQuery]);
  return (
    <Section
      id="sci-bibliography"
      number="7"
      title="Bibliography"
      lede="Every source cited in this tab and in the code. Keys of the literature corpus (T23, PER, FOD …) are those used in citations throughout the app, with the page convention of each document. References of the constant options and gas-transfer parameterisations are read from their metadata in the code."
      tools={
        <button type="button" className="btn btn--small" onClick={() => downloadText(toPlainText(shown), `science-bibliography_${fileStamp()}.txt`)}>
          Download as text
        </button>
      }
    >
      <div className="sci-filters" role="search" aria-label="Filter the bibliography">
        <label className="field sci-filters__search">
          <span className="field__label">Search</span>
          <input
            className="field__input"
            type="search"
            value={inputs.bibQuery}
            placeholder="author, year, journal or key"
            onChange={(e) => setInput('bibQuery', e.target.value)}
          />
        </label>
        <p className="sci-filters__count" role="status">
          {shown.length} of {all.length} entries
        </p>
      </div>
      {ORDER.map((g) => {
        const list = shown.filter((e) => e.group === g);
        if (!list.length) return null;
        return (
          <div key={g} className="sci-bibgroup">
            <h4 className="sci-subhead">{BIB_GROUP_LABEL[g]}</h4>
            <ul className="sci-bib">
              {list.map((e) => (
                <li key={`${e.key}|${e.citation}`}>
                  <span className="sci-bib__key">{e.key}</span>
                  <span className="sci-bib__cite">
                    {e.citation}
                    {e.doi ? (
                      <>
                        {' '}
                        <a href={`https://doi.org/${e.doi}`} target="_blank" rel="noopener noreferrer" className="sci-link">
                          doi:{e.doi}
                        </a>
                      </>
                    ) : null}
                  </span>
                  {e.pages || e.usedFor ? (
                    <span className="sci-bib__meta">
                      {e.pages ? `Pages cited as: ${e.pages}. ` : ''}
                      {e.usedFor ? `Used for: ${e.usedFor}` : ''}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <p className="sci-note">
        Secondary citations that appear only through other papers (e.g. Wanninkhof et al. 2009, Deike 2022 via Halloran; Mann et al. 2009a and
        Waldbusser et al. 2011a via Waldbusser 2013; Galtsoff via Fodrie) are cited in the text as “as cited by”, not listed here.
      </p>
    </Section>
  );
}

/** Memoised: re-renders only when its own inputs or the live facts change. */
export const BibliographySection = memo(BibliographySectionImpl);

import { useState, type ChangeEvent } from 'react';
import type { EventOxygenFile } from './anomalyModel';
import { parseEventOxygenCsv } from './eventOxygenCsv';

export function EventOxygenImport({ file, onChange }: { file: EventOxygenFile | null; onChange: (value: EventOxygenFile | null) => void }) {
  const [reading, setReading] = useState(false);
  const [issues, setIssues] = useState<string[]>([]);

  async function load(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0];
    if (!selected) return;
    event.currentTarget.value = '';
    setReading(true);
    setIssues([]);
    try {
      const result = parseEventOxygenCsv(await selected.text());
      if (Object.keys(result.pairs).length > 0) onChange({ name: selected.name, pairs: result.pairs });
      setIssues(result.issues);
    } catch {
      setIssues(['Could not read this file. Choose a CSV containing the discrete oxygen observations.']);
    } finally {
      setReading(false);
    }
  }

  return (
    <details className="rf-details">
      <summary>Import oxygen observations{file ? ` · ${Object.keys(file.pairs).length} pairs` : ''}</summary>
      <p className="field__hint">
        Choose the discrete carbchem.csv from the <a href="https://doi.org/10.5061/dryad.37pvmcvrq" target="_blank" rel="noreferrer">Tomasetti dataset</a>.
        The app matches reef and control samples by site and UTC time. Your manual oxygen edits take priority.
      </p>
      <input type="file" accept=".csv,text/csv" aria-label="Import event oxygen CSV" onChange={load} disabled={reading} />
      <div role="status">
        {reading ? 'Reading oxygen observations…' : file && <p>{Object.keys(file.pairs).length} of 18 pairs have oxygen from {file.name}.</p>}
        {issues.length > 0 && <ul>{issues.slice(0, 5).map((issue, i) => <li key={i}>{issue}</li>)}</ul>}
        {issues.length > 5 && <p>{issues.length - 5} more import notices.</p>}
      </div>
      {file && <button type="button" className="btn btn--small btn--quiet" disabled={reading} onClick={() => { onChange(null); setIssues([]); }}>Remove imported oxygen</button>}
    </details>
  );
}

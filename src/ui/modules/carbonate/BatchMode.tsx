import { useEffect, useMemo, useRef, useState } from 'react';
import { isConstantChoiceNote, type ParamType } from '../../../engine';
import { Callout, NumberField } from '../../components';
import { parseDelimited, toCSV, type Delimiter } from '../../lib/csv';
import { downloadText, fileStamp } from '../../lib/download';
import { describeError } from '../../lib/errors';
import { formatNumber, plural } from '../../lib/format';
import { PH_SCALE_LABEL } from '../../settings/optionInfo';
import { useSettings } from '../../settings/SettingsContext';
import {
  batchInputKey,
  batchRunCsv,
  batchRunFileStem,
  buildRowInput,
  columnNames,
  CONDITION_FIELDS,
  detectHeader,
  emptyMapping,
  FIELD_INFO,
  fieldLabel,
  rematch,
  solveRow,
  textFingerprint,
  unitHints,
  type BatchField,
  type BatchRun,
  type ColumnLayout,
  type MapChoice,
  type Mapping,
  type RowOutcome,
} from './batch';
import { PARAM_INFO, paramUnit } from './model';
import { PairPicker } from './PairPicker';

/** Warnings only: notes saying which formulation a seacarb option uses are not counted. */
const countWarnings = (messages: readonly string[]): number => messages.filter((m) => !isConstantChoiceNote(m)).length;

const PREVIEW_ROWS = 6;
const TABLE_ROWS = 200;
const ERROR_ROWS = 100;
const CHUNK_MS = 16;

type DelimChoice = 'auto' | Delimiter;

const DELIM_LABEL: Record<DelimChoice, string> = { auto: 'Detect automatically', ',': 'Comma', '\t': 'Tab', ';': 'Semicolon' };

function MappingSelect({
  field,
  choice,
  columns,
  onChange,
  required,
  unit,
}: {
  field: BatchField;
  choice: MapChoice;
  columns: string[];
  onChange: (c: MapChoice) => void;
  required: boolean;
  unit: string;
}) {
  const id = `map-${field}`;
  const value = choice.kind === 'column' ? `c${choice.index}` : choice.kind;
  const fallback = field in FIELD_INFO ? FIELD_INFO[field as keyof typeof FIELD_INFO].fallback : undefined;
  return (
    <div className="mapping__row">
      <label htmlFor={id} className="mapping__label">
        {fieldLabel(field)}
        {unit ? <span className="muted"> ({unit})</span> : null}
        {required ? <span className="mapping__req"> required</span> : null}
      </label>
      <select
        id={id}
        className="select"
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          if (v === 'none') onChange({ kind: 'none' });
          else if (v === 'constant') onChange({ kind: 'constant', value: choice.kind === 'constant' ? choice.value : '' });
          else onChange({ kind: 'column', index: Number(v.slice(1)) });
        }}
      >
        <option value="none">{fallback != null ? `Not in the data (use ${fallback})` : 'Not in the data'}</option>
        <option value="constant">Same value for every row…</option>
        {columns.map((c, i) => (
          <option key={i} value={`c${i}`}>
            Column: {c}
          </option>
        ))}
      </select>
      {choice.kind === 'constant' ? (
        <NumberField
          label={`${fieldLabel(field)} for every row`}
          ariaLabel={`${fieldLabel(field)} for every row`}
          unit={unit || undefined}
          value={choice.value}
          onChange={(v) => onChange({ kind: 'constant', value: v })}
          className="mapping__const"
        />
      ) : null}
    </div>
  );
}

export function BatchMode() {
  const { options } = useSettings();
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [delim, setDelim] = useState<DelimChoice>('auto');
  const [headerChoice, setHeaderChoice] = useState<'auto' | 'yes' | 'no'>('auto');
  const [decimalComma, setDecimalComma] = useState(false);
  const [fillMissing, setFillMissing] = useState(true);
  const [mapping, setMapping] = useState<Mapping>(emptyMapping);
  const [pair, setPair] = useState<[ParamType, ParamType]>(['alkalinity', 'dic']);
  // The last finished computation with the constants, columns, rows and file it was computed from (batch.ts BatchRun).
  const [run, setRun] = useState<BatchRun | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  // Set when the column matching had to be guessed again because the same data now splits into other columns.
  const [rematchNote, setRematchNote] = useState<string | null>(null);
  const cancelRef = useRef<{ cancelled: boolean } | null>(null);

  // The number format (decimal comma, fill values) is used for the delimiter and header detection too.
  const fillValues = useMemo(() => (fillMissing ? [-999, -9999] : []), [fillMissing]);
  const parseOpts = useMemo(() => ({ decimalComma, fillValues }), [decimalComma, fillValues]);
  const parsed = useMemo(
    () => (text.trim() ? parseDelimited(text, delim === 'auto' ? undefined : delim, { decimalComma }) : null),
    [text, delim, decimalComma],
  );
  const hasHeader = useMemo(
    () => (parsed ? (headerChoice === 'auto' ? detectHeader(parsed.rows, parseOpts) : headerChoice === 'yes') : false),
    [parsed, headerChoice, parseOpts],
  );
  const columns = useMemo(() => (parsed ? columnNames(parsed.rows, hasHeader) : []), [parsed, hasHeader]);
  const dataRows = useMemo(() => (parsed ? parsed.rows.slice(hasHeader ? 1 : 0) : []), [parsed, hasHeader]);
  const dataLines = useMemo(() => (parsed ? parsed.lines.slice(hasHeader ? 1 : 0) : []), [parsed, hasHeader]);

  // Everything a result depends on; a run whose key differs from the current one is stale.
  const textKey = useMemo(() => textFingerprint(text), [text]);
  const inputKey = useMemo(
    () => batchInputKey({ textKey, delimiter: delim, header: headerChoice, decimalComma, fillValues, mapping, pair, options }),
    [textKey, delim, headerChoice, decimalComma, fillValues, mapping, pair, options],
  );
  const stale = run !== null && run.key !== inputKey;

  // Match the columns again when they change (batch.ts rematch): new data is guessed afresh; the same data read with
  // other settings keeps every choice whose column index still points to the same column, and says so when it cannot.
  const layoutRef = useRef<ColumnLayout | null>(null);
  const delimiterFound = parsed ? parsed.delimiter : null;
  const layoutKey = [textKey, delimiterFound ?? '', String(hasHeader), ...columns].join('\u0001');
  useEffect(() => {
    const next: ColumnLayout = { textKey, delimiter: delimiterFound, columns, hasHeader };
    const r = rematch(layoutRef.current, next, mapping, pair);
    layoutRef.current = next;
    if (!r) return;
    setMapping(r.mapping);
    setPair(r.pair);
    setRun(null);
    setRematchNote(
      r.replaced && delimiterFound
        ? `With these settings the data splits into ${plural(columns.length, 'column')} at each ${DELIM_LABEL[delimiterFound].toLowerCase()}, so the columns chosen before no longer hold the same data. The column choices were guessed again from the new column names${hasHeader ? '' : ' (without a header row nothing can be guessed)'}; values set for every row were kept. Check the matching below.`
        : null,
    );
    // layoutKey captures the text, the delimiter, the header choice and the column names by content
  }, [layoutKey]); // deps by content, not identity

  useEffect(() => () => {
    if (cancelRef.current) cancelRef.current.cancelled = true;
  }, []);

  // Only the parameters of the pair are read (buildRowInput), so only they get unit hints.
  const hints = useMemo(
    () => (parsed ? unitHints(dataRows, mapping, parseOpts, columns, options.pHScale, pair) : []),
    [parsed, dataRows, mapping, parseOpts, columns, options.pHScale, pair],
  );
  const setChoice = (f: BatchField, c: MapChoice) => {
    setRematchNote(null);
    setMapping((m) => ({ ...m, [f]: c }));
  };

  const missingRequired: string[] = [];
  for (const p of pair) if (mapping[p].kind === 'none') missingRequired.push(PARAM_INFO[p].short);
  if (mapping.temperature.kind === 'none') missingRequired.push('temperature');
  if (mapping.salinity.kind === 'none') missingRequired.push('salinity');

  const onFile = async (file: File | undefined) => {
    setFileError(null);
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      setFileError('This file is larger than 20 MB. Split it into smaller files.');
      return;
    }
    try {
      const t = await file.text();
      setText(t);
      setFileName(file.name);
    } catch (e) {
      setFileError(`Could not read the file: ${describeError(e)}`);
    }
  };

  const compute = () => {
    if (!parsed) return;
    if (cancelRef.current) cancelRef.current.cancelled = true;
    const token = { cancelled: false };
    cancelRef.current = token;
    // Snapshot of the inputs when Compute is clicked: the rows are solved with these, and the finished run keeps them.
    const snap = { options, columns, dataRows, dataLines, mapping, pair, parseOpts, fileName, key: inputKey };
    const total = snap.dataRows.length;
    const results: RowOutcome[] = new Array(total);
    let i = 0;
    setRun(null);
    setProgress({ done: 0, total });
    const step = () => {
      if (token.cancelled) return;
      const deadline = performance.now() + CHUNK_MS;
      while (i < total && performance.now() < deadline) {
        const line = snap.dataLines[i];
        const built = buildRowInput(snap.dataRows[i], snap.mapping, snap.pair, snap.columns, snap.parseOpts);
        if ('error' in built) results[i] = { line, error: built.error };
        else {
          const solved = solveRow(built.input, snap.options);
          results[i] = 'error' in solved ? { line, input: built.input, error: solved.error } : { line, input: built.input, result: solved.result };
        }
        i++;
      }
      setProgress({ done: i, total });
      if (i < total) window.setTimeout(step, 0);
      else {
        setRun({ outcomes: results, options: snap.options, columns: snap.columns, dataRows: snap.dataRows, fileName: snap.fileName, key: snap.key });
        setProgress(null);
      }
    };
    window.setTimeout(step, 0);
  };

  const cancel = () => {
    if (cancelRef.current) cancelRef.current.cancelled = true;
    setProgress(null);
  };

  const outcomes = run?.outcomes ?? null;
  const errors = outcomes ? outcomes.filter((o) => o.error) : [];
  const solved = outcomes ? outcomes.length - errors.length : 0;
  const anyOutput = outcomes?.some((o) => o.result?.output) ?? false;
  // Input labels use the current Settings (what the next computation reads); results use the run's own scale.
  const scale = PH_SCALE_LABEL[options.pHScale];
  const runScale = run ? PH_SCALE_LABEL[run.options.pHScale] : scale;

  const download = () => {
    if (!run) return;
    downloadText(toCSV(batchRunCsv(run)), `${batchRunFileStem(run)}_carbonate-system_${fileStamp()}.csv`, 'text/csv;charset=utf-8');
  };

  return (
    <div className="batch">
      <section className="batch__step" aria-labelledby="batch-step-1">
        <h2 id="batch-step-1" className="batch__title">
          1. Add data
        </h2>
        <p className="muted">
          Paste a table (CSV or tab-separated, e.g. from a spreadsheet) or open a file. One sample per row; a header
          row helps the column matching.
        </p>
        <div className="batch__source">
          <label className="field">
            <span className="field__label">Paste data</span>
            <textarea
              className="textarea"
              value={text}
              spellCheck={false}
              placeholder={'TA\tDIC\tT\tS\n2300\t2000\t25\t35'}
              onChange={(e) => {
                setText(e.target.value);
                setFileName(null);
              }}
            />
          </label>
          <div className="batch__options">
            <label className="field">
              <span className="field__label">Or open a file</span>
              <input
                type="file"
                accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
                onChange={(e) => {
                  void onFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            {fileName ? <p className="field__hint">Loaded {fileName}</p> : null}
            {fileError ? <p className="field__error">{fileError}</p> : null}
            <label className="field">
              <span className="field__label">Delimiter</span>
              <select className="select" value={delim} onChange={(e) => setDelim(e.target.value as DelimChoice)}>
                {(Object.keys(DELIM_LABEL) as DelimChoice[]).map((d) => (
                  <option key={d} value={d}>
                    {DELIM_LABEL[d]}
                    {d === 'auto' && parsed ? ` (found: ${DELIM_LABEL[parsed.delimiter].toLowerCase()})` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field__label">First row</span>
              <select className="select" value={headerChoice} onChange={(e) => setHeaderChoice(e.target.value as 'auto' | 'yes' | 'no')}>
                <option value="auto">Detect automatically{parsed ? ` (${hasHeader ? 'header' : 'data'})` : ''}</option>
                <option value="yes">Is a header</option>
                <option value="no">Is data</option>
              </select>
            </label>
            <label className="check">
              <input type="checkbox" checked={decimalComma} onChange={(e) => setDecimalComma(e.target.checked)} />
              <span>Decimal comma (8,05)</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={fillMissing} onChange={(e) => setFillMissing(e.target.checked)} />
              <span>Treat −999 and −9999 as missing</span>
            </label>
          </div>
        </div>
        {parsed ? (
          <div className="batch__preview">
            <p className="muted">
              {plural(dataRows.length, 'data row')}, {plural(columns.length, 'column')}. First rows:
            </p>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    {columns.map((c, i) => (
                      <th key={i} scope="col">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {dataRows.slice(0, PREVIEW_ROWS).map((r, i) => (
                    <tr key={i}>
                      {columns.map((_, j) => (
                        <td key={j}>{r[j] ?? ''}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </section>

      {parsed ? (
        <section className="batch__step" aria-labelledby="batch-step-2">
          <h2 id="batch-step-2" className="batch__title">
            2. Match columns
          </h2>
          {rematchNote ? (
            <Callout tone="warn" title="Column matching guessed again">
              <p>{rematchNote}</p>
            </Callout>
          ) : null}
          <div className="batch__mapping">
            <fieldset className="inputs__section">
              <legend className="inputs__legend" id="bt-pair-label">
                Known pair
              </legend>
              <PairPicker
                pair={pair}
                onChange={(p) => {
                  setRematchNote(null);
                  setPair(p);
                }}
                idPrefix="bt"
              />
              {pair.map((p) => (
                <MappingSelect
                  key={p}
                  field={p}
                  choice={mapping[p]}
                  columns={columns}
                  required
                  unit={p === 'pH' ? scale : paramUnit(p, options.pHScale)}
                  onChange={(c) => setChoice(p, c)}
                />
              ))}
            </fieldset>
            <fieldset className="inputs__section">
              <legend className="inputs__legend">Conditions and nutrients</legend>
              {CONDITION_FIELDS.map((f) => (
                <MappingSelect
                  key={f}
                  field={f}
                  choice={mapping[f]}
                  columns={columns}
                  required={f === 'temperature' || f === 'salinity'}
                  unit={FIELD_INFO[f].unit}
                  onChange={(c) => setChoice(f, c)}
                />
              ))}
              <p className="field__hint">
                Mapping an output temperature solves every row again at that temperature (and output pressure, 0 if not
                mapped), conserving TA, DIC and salinity.
              </p>
            </fieldset>
          </div>
          {hints.length > 0 ? (
            <Callout tone="warn" title="Check the units">
              <ul>
                {hints.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </Callout>
          ) : null}
        </section>
      ) : null}

      {parsed ? (
        <section className="batch__step" aria-labelledby="batch-step-3">
          <h2 id="batch-step-3" className="batch__title">
            3. Compute
          </h2>
          <div className="results__toolbar">
            <button
              type="button"
              className="btn btn--primary"
              disabled={missingRequired.length > 0 || dataRows.length === 0 || progress != null}
              onClick={compute}
            >
              Compute {plural(dataRows.length, 'row')}
            </button>
            {progress ? (
              <>
                <progress max={progress.total} value={progress.done} aria-label="Batch progress" />
                <span className="muted" role="status">
                  {progress.done} of {progress.total}
                </span>
                <button type="button" className="btn" onClick={cancel}>
                  Stop
                </button>
              </>
            ) : null}
            {run ? (
              <button
                type="button"
                className="btn"
                onClick={download}
                title={stale ? 'The CSV holds the last computation: its input rows, constants and pH scale, not the current inputs.' : undefined}
              >
                {stale ? 'Download results CSV (last computation)' : 'Download results CSV'}
              </button>
            ) : null}
          </div>
          {missingRequired.length > 0 ? (
            <p className="field__hint">Match a column (or a constant) for: {missingRequired.join(', ')}.</p>
          ) : null}

          {run && outcomes ? (
            <>
              {stale ? (
                <Callout tone="warn" title="Inputs, file or constants changed since this batch was computed: compute again">
                  <p>
                    The table below and the results CSV still show the last computation, labelled with the constants and pH
                    scale it used; each CSV row carries the input cells it was computed from.
                  </p>
                </Callout>
              ) : null}
              <p className="batch__summary" role="status">
                {plural(outcomes.length, 'row')}: {solved} solved, {plural(errors.length, 'row')} with errors. Constants:{' '}
                {run.options.k1k2}, {run.options.kso4}, {run.options.kf}, {run.options.totalBoron}; pH on the {runScale}.
                {run.fileName ? ` File: ${run.fileName}.` : ''}
              </p>
              {errors.length > 0 ? (
                <Callout tone="error" title={`${plural(errors.length, 'row')} could not be solved`}>
                  <ul className="batch__errors">
                    {errors.slice(0, ERROR_ROWS).map((o) => (
                      <li key={o.line}>
                        Line {o.line}: {o.error}
                      </li>
                    ))}
                  </ul>
                  {errors.length > ERROR_ROWS ? <p>The CSV lists every error.</p> : null}
                </Callout>
              ) : null}
              <div className="table-scroll" style={{ maxHeight: 460 }}>
                <table className="data-table">
                  <caption className="visually-hidden">Batch results</caption>
                  <thead>
                    <tr>
                      <th scope="col">Line</th>
                      <th scope="col" className="n">TA</th>
                      <th scope="col" className="n">DIC</th>
                      <th scope="col" className="n">pH ({runScale})</th>
                      <th scope="col" className="n">pCO₂</th>
                      <th scope="col" className="n">Ω ar</th>
                      <th scope="col" className="n">Ω ca</th>
                      <th scope="col" className="n">Revelle</th>
                      <th scope="col" className="n">ψ</th>
                      {anyOutput ? (
                        <>
                          <th scope="col" className="n">pH out</th>
                          <th scope="col" className="n">pCO₂ out</th>
                          <th scope="col" className="n">Ω ar out</th>
                        </>
                      ) : null}
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {outcomes.slice(0, TABLE_ROWS).map((o) => {
                      const s = o.result?.input;
                      const out = o.result?.output;
                      return (
                        <tr key={o.line} className={o.error ? 'is-error' : undefined}>
                          <td>{o.line}</td>
                          <td className="n">{s ? formatNumber(s.alkalinity, { decimals: 1 }) : '—'}</td>
                          <td className="n">{s ? formatNumber(s.dic, { decimals: 1 }) : '—'}</td>
                          <td className="n">{s ? formatNumber(s.pH, { decimals: 4 }) : '—'}</td>
                          <td className="n">{s ? formatNumber(s.pCO2, { decimals: 1 }) : '—'}</td>
                          <td className="n">{s ? formatNumber(s.saturationAragonite, { decimals: 3 }) : '—'}</td>
                          <td className="n">{s ? formatNumber(s.saturationCalcite, { decimals: 3 }) : '—'}</td>
                          <td className="n">{s ? formatNumber(s.buffers.revelleFactor, { decimals: 3 }) : '—'}</td>
                          <td className="n">{s ? formatNumber(s.buffers.psi, { decimals: 4 }) : '—'}</td>
                          {anyOutput ? (
                            <>
                              <td className="n">{out ? formatNumber(out.pH, { decimals: 4 }) : '—'}</td>
                              <td className="n">{out ? formatNumber(out.pCO2, { decimals: 1 }) : '—'}</td>
                              <td className="n">{out ? formatNumber(out.saturationAragonite, { decimals: 3 }) : '—'}</td>
                            </>
                          ) : null}
                          <td className={o.error ? 'batch__status-error' : undefined}>
                            {o.error ? o.error : s && countWarnings(s.warnings) > 0 ? `${plural(countWarnings(s.warnings), 'warning')}` : 'ok'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {outcomes.length > TABLE_ROWS ? (
                <p className="field__hint">
                  Showing the first {TABLE_ROWS} rows. The CSV contains every row with all outputs at full precision.
                </p>
              ) : null}
              <p className="field__hint">
                The CSV repeats each row&rsquo;s original cells. A text cell that starts with =, +, - or @ and is not a
                number (e.g. a sample label such as &ldquo;+ctrl&rdquo;) is written with a leading apostrophe so that
                spreadsheets show it as text instead of running it as a formula; R and pandas read the apostrophe as part
                of the text. Numbers such as -1.5 or +2 are written unchanged.
              </p>
            </>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

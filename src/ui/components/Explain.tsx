import { useId, useRef } from 'react';
import { GLOSSARY, type GlossaryEntry, type GlossaryKey } from '../glossary';
import { useAnchoredPopover } from './popover';

/**
 * Small "?" button that opens a one-sentence definition with its reference. Keyboard: Enter/Space opens, Esc closes.
 * Pass `term` for a shared glossary entry, or `entry` for a module-local definition (modules keep their own
 * glossary files so the shared one is not edited concurrently).
 */
export function Explain(props: { term: GlossaryKey } | { entry: GlossaryEntry }) {
  const entry = 'entry' in props ? props.entry : GLOSSARY[props.term];
  const popId = `explain-${useId().replace(/[^\w-]/g, '')}`;
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLSpanElement>(null);
  const { open, onBeforeToggle, onToggle } = useAnchoredPopover(btnRef, popRef);
  // Spans, not div/p: Explain is often placed inside a <p> or a label, where block elements are invalid HTML.
  // The popover is position: fixed, so it lays out as a block anyway.
  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="explain-btn"
        popoverTarget={popId}
        aria-expanded={open}
        aria-controls={popId}
        aria-label={`Explain: ${entry.term}`}
        title={`What is ${entry.term}?`}
      >
        ?
      </button>
      <span
        ref={popRef}
        id={popId}
        popover="auto"
        className="popover"
        role="note"
        onBeforeToggle={onBeforeToggle}
        onToggle={onToggle}
      >
        <span className="popover__p">
          <strong>{entry.term}</strong>: {entry.definition}
        </span>
        <span className="popover__p popover__ref">{entry.reference}</span>
      </span>
    </>
  );
}

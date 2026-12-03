import type { ReactNode } from 'react';

/**
 * Placeholder panel for a module that is still being built. Each module folder's index.tsx default-exports its tab
 * component; replacing that file swaps the placeholder for the real module without touching the app shell.
 */
export function ModulePlaceholder({
  title,
  summary,
  planned,
}: {
  title: string;
  summary: ReactNode;
  planned: string[];
}) {
  return (
    <section className="placeholder" aria-labelledby="placeholder-title">
      <h2 id="placeholder-title" className="placeholder__title">
        {title}
      </h2>
      <p className="placeholder__summary">{summary}</p>
      <p className="placeholder__status">This module is in development. It will include:</p>
      <ul className="placeholder__list">
        {planned.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

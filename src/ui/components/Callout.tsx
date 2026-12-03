import type { ReactNode } from 'react';

export type CalloutTone = 'info' | 'warn' | 'error';

function Icon({ tone }: { tone: CalloutTone }) {
  // Simple geometric glyphs: circle-i (info), triangle-! (warning), octagon-x (error). Status never relies on colour alone.
  if (tone === 'warn') {
    return (
      <svg className="callout__icon" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M8 1.6 15 14H1z" fill="none" stroke="var(--warn-mark)" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M8 6v3.6" stroke="var(--warn-ink)" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="8" cy="11.8" r="0.95" fill="var(--warn-ink)" />
      </svg>
    );
  }
  if (tone === 'error') {
    return (
      <svg className="callout__icon" viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M5.2 1.5h5.6l3.7 3.7v5.6l-3.7 3.7H5.2l-3.7-3.7V5.2z"
          fill="none"
          stroke="var(--err-mark)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="m5.8 5.8 4.4 4.4m0-4.4-4.4 4.4" stroke="var(--err-ink)" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg className="callout__icon" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.6" fill="none" stroke="var(--accent)" strokeWidth="1.5" />
      <path d="M8 7.2v4" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="8" cy="4.9" r="0.95" fill="var(--accent)" />
    </svg>
  );
}

const TONE_LABEL: Record<CalloutTone, string> = { info: 'Note', warn: 'Warning', error: 'Error' };

export function Callout({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: CalloutTone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`callout callout--${tone}${className ? ` ${className}` : ''}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <Icon tone={tone} />
      <div className="callout__title">
        <span className="visually-hidden">{TONE_LABEL[tone]}: </span>
        {title ?? TONE_LABEL[tone]}
      </div>
      {children ? <div className="callout__body">{children}</div> : null}
    </div>
  );
}

/**
 * Chart colour roles. Series colours are CSS custom properties (see styles/tokens.css) so they switch with the theme;
 * pass them to marks through `style` so exports can resolve them with getComputedStyle.
 *
 * Categorical slots must be assigned in fixed order and follow the entity, never its rank.
 */
export type SeriesSlot = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export function seriesColor(slot: SeriesSlot | number): string {
  const s = ((Math.max(1, Math.round(slot)) - 1) % 8) + 1;
  return `var(--series-${s})`;
}

export const INK = 'var(--chart-ink)';
export const INK_2 = 'var(--chart-ink-2)';
export const MUTED = 'var(--chart-muted)';
export const SURFACE = 'var(--chart-surface)';
export const GRID = 'var(--chart-grid)';
export const AXIS = 'var(--chart-axis)';

/** Dash patterns used as a second channel next to colour (stroke widths ~1.25–2 px). */
export const DASH = {
  solid: '',
  dashed: '6 4',
  dotted: '1.5 3.5',
  dashDot: '9 3 2 3',
  long: '12 5',
} as const;

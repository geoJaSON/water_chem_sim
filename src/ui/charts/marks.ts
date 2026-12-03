/**
 * Bar path with a rounded data end (4 px) and a square end at the baseline.
 * `end` names the side that carries the data value.
 */
export function barPath(
  x: number,
  y: number,
  w: number,
  h: number,
  end: 'top' | 'bottom' | 'left' | 'right',
  radius = 4,
): string {
  if (!(w > 0) || !(h > 0)) return '';
  const r = Math.max(0, Math.min(radius, end === 'top' || end === 'bottom' ? Math.min(w / 2, h) : Math.min(h / 2, w)));
  const x1 = x + w;
  const y1 = y + h;
  switch (end) {
    case 'top':
      return `M${x},${y1}V${y + r}Q${x},${y} ${x + r},${y}H${x1 - r}Q${x1},${y} ${x1},${y + r}V${y1}Z`;
    case 'bottom':
      return `M${x},${y}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x1 - r}Q${x1},${y1} ${x1},${y1 - r}V${y}Z`;
    case 'right':
      return `M${x},${y}H${x1 - r}Q${x1},${y} ${x1},${y + r}V${y1 - r}Q${x1},${y1} ${x1 - r},${y1}H${x}Z`;
    case 'left':
      return `M${x1},${y}H${x + r}Q${x},${y} ${x},${y + r}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x1}Z`;
  }
}

/** Rough text width for layout before render (px), for UI sans at ~11.5 px. */
export function textWidth(text: string, px = 11.5): number {
  return text.length * px * 0.56;
}

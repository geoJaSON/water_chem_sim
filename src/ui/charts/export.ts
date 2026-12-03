/**
 * Chart export: standalone SVG (computed styles inlined so theme variables resolve), PNG at 2× via canvas, and CSV.
 * The exported figure includes the chart title, subtitle (conditions) and a legend, so a saved image is
 * self-describing.
 */
import { toCSV, type Cell } from '../lib/csv';
import { downloadBlob, downloadText, fileStamp, safeFilename } from '../lib/download';

const SVG_NS = 'http://www.w3.org/2000/svg';

const STYLE_PROPS = [
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'opacity',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-variant-numeric',
  'text-anchor',
  'dominant-baseline',
  'letter-spacing',
  'paint-order',
  'visibility',
  'display',
];

export interface ExportLegendItem {
  label: string;
  color: string;
  dash?: string;
  kind?: 'line' | 'rect' | 'point';
}

export interface ChartExportSpec {
  svg: SVGSVGElement;
  title?: string;
  subtitle?: string;
  legend?: ExportLegendItem[];
}

function inlineStyles(source: Element, target: Element): void {
  const cs = getComputedStyle(source);
  const decl: string[] = [];
  for (const p of STYLE_PROPS) {
    const v = cs.getPropertyValue(p);
    if (v) decl.push(`${p}:${v}`);
  }
  target.setAttribute('style', decl.join(';'));
  target.removeAttribute('class');
  target.removeAttribute('tabindex');
}

/** Resolve any CSS colour (including var(--…)) to its computed value in the context of an element. */
export function resolveColor(value: string, context: Element): string {
  const probe = document.createElementNS(SVG_NS, 'rect');
  probe.style.fill = value;
  context.appendChild(probe);
  const c = getComputedStyle(probe).fill;
  probe.remove();
  return c || value;
}

function svgSize(svg: SVGSVGElement): { width: number; height: number } {
  const r = svg.getBoundingClientRect();
  const width = Math.round(r.width || svg.width.baseVal.value || 640);
  const height = Math.round(r.height || svg.height.baseVal.value || 400);
  return { width, height };
}

function el<K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

export function buildExportSvg(spec: ChartExportSpec): { text: string; width: number; height: number } {
  const { svg } = spec;
  const { width, height: plotHeight } = svgSize(svg);
  const fontFamily = getComputedStyle(svg).fontFamily || 'sans-serif';
  const background = resolveColor('var(--chart-surface)', svg);
  const ink = resolveColor('var(--chart-ink)', svg);
  const ink2 = resolveColor('var(--chart-ink-2)', svg);

  // Clone the plot with every computed style inlined, dropping interaction-only layers.
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const src = [svg, ...Array.from(svg.querySelectorAll('*'))];
  const dst = [clone, ...Array.from(clone.querySelectorAll('*'))];
  for (let i = 0; i < src.length && i < dst.length; i++) inlineStyles(src[i], dst[i]);
  clone.querySelectorAll('[data-export="exclude"]').forEach((n) => n.remove());

  const padX = 12;
  const titleH = spec.title ? 26 : 0;
  const subtitleH = spec.subtitle ? 18 : 0;
  const headerH = titleH + subtitleH + (titleH || subtitleH ? 8 : 0);

  // Legend layout (approximate text widths: 6.4 px per character at 11.5 px).
  const legend = spec.legend ?? [];
  const items: { item: ExportLegendItem; x: number; row: number }[] = [];
  let cx = padX;
  let row = 0;
  for (const item of legend) {
    const w = 26 + item.label.length * 6.4 + 18;
    if (cx + w > width - padX && cx > padX) {
      row++;
      cx = padX;
    }
    items.push({ item, x: cx, row });
    cx += w;
  }
  const legendH = legend.length ? (row + 1) * 20 + 10 : 0;
  const totalH = headerH + plotHeight + legendH;

  // (No explicit xmlns attribute: XMLSerializer emits it for elements created in the SVG namespace, and setting it
  // by hand can produce a duplicate attribute.)
  const root = el('svg', {
    width,
    height: totalH,
    viewBox: `0 0 ${width} ${totalH}`,
    'font-family': fontFamily,
  });
  root.appendChild(el('rect', { x: 0, y: 0, width, height: totalH, fill: background }));
  if (spec.title) {
    const t = el('text', { x: padX, y: 20, fill: ink, 'font-size': 15, 'font-weight': 600 });
    t.textContent = spec.title;
    root.appendChild(t);
  }
  if (spec.subtitle) {
    const t = el('text', { x: padX, y: titleH + 14, fill: ink2, 'font-size': 12 });
    t.textContent = spec.subtitle;
    root.appendChild(t);
  }
  clone.setAttribute('x', '0');
  clone.setAttribute('y', String(headerH));
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(plotHeight));
  clone.removeAttribute('role');
  root.appendChild(clone);

  const lg = el('g', { transform: `translate(0,${headerH + plotHeight + 6})` });
  for (const { item, x, row: r } of items) {
    const y = r * 20 + 10;
    const color = resolveColor(item.color, svg);
    if (item.kind === 'rect') {
      lg.appendChild(el('rect', { x, y: y - 5, width: 14, height: 10, rx: 2, fill: color }));
    } else if (item.kind === 'point') {
      lg.appendChild(el('circle', { cx: x + 7, cy: y, r: 4.5, fill: color }));
    } else {
      const attrs: Record<string, string | number> = {
        x1: x,
        x2: x + 20,
        y1: y,
        y2: y,
        stroke: color,
        'stroke-width': 2,
        'stroke-linecap': 'round',
      };
      if (item.dash) attrs['stroke-dasharray'] = item.dash;
      lg.appendChild(el('line', attrs));
    }
    const t = el('text', { x: x + 26, y: y + 4, fill: ink2, 'font-size': 11.5 });
    t.textContent = item.label;
    lg.appendChild(t);
  }
  root.appendChild(lg);

  const text = `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(root)}`;
  return { text, width, height: totalH };
}

export function exportFilename(name: string, ext: string): string {
  return `${safeFilename(name)}_${fileStamp()}.${ext}`;
}

export function downloadSvg(spec: ChartExportSpec, name: string): void {
  const { text } = buildExportSvg(spec);
  downloadText(text, exportFilename(name, 'svg'), 'image/svg+xml;charset=utf-8');
}

export async function downloadPng(spec: ChartExportSpec, name: string, scale = 2): Promise<void> {
  const { text, width, height } = buildExportSvg(spec);
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('The chart image could not be rendered for PNG export.'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is unavailable in this browser.');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('PNG encoding failed.');
    downloadBlob(blob, exportFilename(name, 'png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadCsv(rows: Cell[][], name: string): void {
  downloadText(toCSV(rows), exportFilename(name, 'csv'), 'text/csv;charset=utf-8');
}

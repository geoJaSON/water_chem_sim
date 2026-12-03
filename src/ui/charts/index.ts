/**
 * Shared, reusable chart components (pure SVG + d3-scale / d3-shape / d3-contour / d3-array).
 * Every chart is wrapped in ChartFrame: title, subtitle, table view and an Export menu (SVG, PNG 2×, CSV).
 * Colours come from CSS variables (styles/tokens.css) and switch with the theme.
 */
import '../styles/charts.css';

export {
  TaDicDiagram,
  ISOLINE_STYLE,
  DEFAULT_ISOLINE_LEVELS,
  DEFAULT_ZOOM_PRESETS,
  arrowHead,
  clipLineToRange,
  fitRange,
  type DiagramLine,
  type DiagramPath,
  type DiagramPoint,
  type DiagramRegion,
  type DiagramVector,
  type IsolineFamily,
  type ReferenceIsoline,
  type TaDicDiagramProps,
  type TaDicPoint,
  type TaDicRange,
  type ZoomPreset,
} from './TaDicDiagram';
export { LineChart, nearestIndex, type LineBand, type LineChartProps, type LineSeries, type ReferenceLine } from './LineChart';
export { Histogram, type HistogramMarker, type HistogramProps } from './Histogram';
export { BarChart, type BarChartProps, type BarDatum } from './BarChart';
export { TornadoChart, type TornadoChartProps, type TornadoDatum } from './TornadoChart';
export { ChartFrame, ChartTable, LegendItem, type ChartFrameProps } from './ChartFrame';
export { ExportMenu } from './ExportMenu';
export {
  buildExportSvg,
  downloadCsv,
  downloadPng,
  downloadSvg,
  resolveColor,
  type ChartExportSpec,
  type ExportLegendItem,
} from './export';
export { AxisBottom, AxisVertical, GridLines } from './Axes';
export { Tooltip, TooltipRow } from './Tooltip';
export { DASH, seriesColor, type SeriesSlot } from './colors';
export { barPath } from './marks';
export { useElementWidth } from './useElementWidth';
export { extractIsolines, type Polyline } from './isolines';
export { computeGrid, gridKey, ISOLINE_FAMILIES, type FieldGrid, type GridRequest } from './taDicGrid';

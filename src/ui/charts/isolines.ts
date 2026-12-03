/**
 * Isolines from a gridded field with d3-contour (marching squares, linear interpolation along cell edges).
 *
 * d3-contour returns closed polygons: rings are closed along the outer frame of the grid and around invalid (NaN)
 * nodes, which it treats as "below every threshold". Those edges are not isolines. Each ring segment is therefore
 * mapped back to the marching-squares cell that produced it (the segment midpoint lies inside its cell; grid value
 * (i, j) sits at contour coordinate (i + 0.5, j + 0.5)), and the segment is kept only if all four corner values of
 * that cell are finite and the cell is inside the grid. The kept segments are joined into polylines.
 */
import { contours } from 'd3-contour';

export type XY = [number, number];

export interface Polyline {
  points: XY[];
  closed: boolean;
}

export function extractIsolines(values: Float64Array, nx: number, ny: number, threshold: number): Polyline[] {
  if (!Number.isFinite(threshold) || nx < 2 || ny < 2) return [];
  const generator = contours().size([nx, ny]).smooth(true);
  // d3 only indexes into the array, so a Float64Array is safe at runtime.
  const multi = generator.contour(values as unknown as number[], threshold);

  const singleCellValid = (cx: number, cy: number): boolean => {
    if (cx < 0 || cy < 0 || cx > nx - 2 || cy > ny - 2) return false;
    const k = cy * nx + cx;
    return (
      Number.isFinite(values[k]) &&
      Number.isFinite(values[k + 1]) &&
      Number.isFinite(values[k + nx]) &&
      Number.isFinite(values[k + nx + 1])
    );
  };
  // Candidate cell indices for a coordinate: a midpoint exactly on a cell boundary (a segment running along a cell
  // edge, which happens when d3 snaps a point next to a NaN node onto a grid node) belongs to both neighbours, and
  // both must be valid.
  const candidates = (f: number): number[] => {
    const r = Math.round(f);
    return Math.abs(f - r) < 1e-9 ? [r - 1, r] : [Math.floor(f)];
  };
  const cellValid = (a: XY, b: XY): boolean => {
    const fx = (a[0] + b[0]) / 2 - 0.5;
    const fy = (a[1] + b[1]) / 2 - 0.5;
    for (const cx of candidates(fx)) for (const cy of candidates(fy)) if (!singleCellValid(cx, cy)) return false;
    return true;
  };

  const lines: Polyline[] = [];
  for (const polygon of multi.coordinates) {
    for (const ringRaw of polygon) {
      const ring = ringRaw as XY[];
      const n = ring.length;
      if (n < 2) continue;
      const ok: boolean[] = new Array(n - 1);
      let allOk = true;
      for (let i = 0; i < n - 1; i++) {
        ok[i] = cellValid(ring[i], ring[i + 1]);
        if (!ok[i]) allOk = false;
      }
      if (allOk) {
        lines.push({ points: ring.map((p) => [p[0], p[1]] as XY), closed: true });
        continue;
      }
      const runs: XY[][] = [];
      let current: XY[] | null = null;
      for (let i = 0; i < n - 1; i++) {
        if (ok[i]) {
          if (!current) current = [[ring[i][0], ring[i][1]]];
          current.push([ring[i + 1][0], ring[i + 1][1]]);
        } else if (current) {
          runs.push(current);
          current = null;
        }
      }
      if (current) {
        // The ring is closed (last point = first point): a run reaching the end continues into the first run.
        if (ok[0] && runs.length > 0) runs[0] = current.concat(runs[0].slice(1));
        else runs.push(current);
      }
      for (const r of runs) if (r.length >= 2) lines.push({ points: r, closed: false });
    }
  }
  return lines;
}

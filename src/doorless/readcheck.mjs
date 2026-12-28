// Adapted from doorlessai/explainer-video @ e01d8419b920ccc7f8f8406b6bb21a48ff40942d
// Copyright (c) 2026 Crazy Mei. MIT. See LICENSE in this directory.
export function overlapMetrics(a, b) {
  const ix0 = Math.max(a.x0, b.x0);
  const iy0 = Math.max(a.y0, b.y0);
  const ix1 = Math.min(a.x1, b.x1);
  const iy1 = Math.min(a.y1, b.y1);
  const iw = Math.max(0, ix1 - ix0);
  const ih = Math.max(0, iy1 - iy0);
  const inter = iw * ih;
  if (inter <= 0) return 0;
  // Sun Studio passes fractional viewport coordinates. A one-pixel floor would
  // treat every label as a full-screen rectangle and hide real collisions.
  const areaA = (a.x1 - a.x0) * (a.y1 - a.y0);
  const areaB = (b.x1 - b.x0) * (b.y1 - b.y0);
  return inter / Math.min(areaA, areaB);
}

export const TEXT_OVERLAP=0.32;
export const OBSTACLE_OVERLAP=0.25;

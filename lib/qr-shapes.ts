import type {
  QrCornerBorderStyle,
  QrCornerCenterStyle,
  QrDotStyle,
} from "./qr-design";

export interface NeighborFlags {
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
}

const f = (n: number): string => Number(n.toFixed(3)).toString();

function roundedRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number
): string {
  return [
    `M${f(x + tl)},${f(y)}`,
    `H${f(x + w - tr)}`,
    tr > 0 ? `Q${f(x + w)},${f(y)} ${f(x + w)},${f(y + tr)}` : `L${f(x + w)},${f(y)}`,
    `V${f(y + h - br)}`,
    br > 0
      ? `Q${f(x + w)},${f(y + h)} ${f(x + w - br)},${f(y + h)}`
      : `L${f(x + w)},${f(y + h)}`,
    `H${f(x + bl)}`,
    bl > 0 ? `Q${f(x)},${f(y + h)} ${f(x)},${f(y + h - bl)}` : `L${f(x)},${f(y + h)}`,
    `V${f(y + tl)}`,
    tl > 0 ? `Q${f(x)},${f(y)} ${f(x + tl)},${f(y)}` : `L${f(x)},${f(y)}`,
    "Z",
  ].join(" ");
}

function starPath(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number,
  rotationOffset = -Math.PI / 2
): string {
  const parts: string[] = [];
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = rotationOffset + (i * Math.PI) / points;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    parts.push(`${i === 0 ? "M" : "L"}${f(px)},${f(py)}`);
  }
  return parts.join("") + "Z";
}

function heartPath(cx: number, cy: number, size: number): string {
  const s = size * 0.48;
  const topY = cy - s * 0.25;
  const bottomY = cy + s * 0.95;
  return [
    `M${f(cx)},${f(bottomY)}`,
    `C${f(cx - s * 1.15)},${f(cy + s * 0.2)} ${f(cx - s * 1.15)},${f(topY - s * 0.65)} ${f(cx - s * 0.5)},${f(topY - s * 0.55)}`,
    `C${f(cx - s * 0.18)},${f(topY - s * 0.5)} ${f(cx)},${f(topY - s * 0.15)} ${f(cx)},${f(topY - s * 0.1)}`,
    `C${f(cx)},${f(topY - s * 0.15)} ${f(cx + s * 0.18)},${f(topY - s * 0.5)} ${f(cx + s * 0.5)},${f(topY - s * 0.55)}`,
    `C${f(cx + s * 1.15)},${f(topY - s * 0.65)} ${f(cx + s * 1.15)},${f(cy + s * 0.2)} ${f(cx)},${f(bottomY)}`,
    "Z",
  ].join(" ");
}

/**
 * Generates an SVG path fragment for a single QR data module at (x, y) of size `s`.
 * All modules append cleanly into one combined <path> for crisp rendering and tiny SVGs.
 */
export function buildDotModulePath(
  style: QrDotStyle,
  x: number,
  y: number,
  s: number,
  neighbors: NeighborFlags
): string {
  const cx = x + s / 2;
  const cy = y + s / 2;

  switch (style) {
    case "square":
      return `M${f(x)},${f(y)}h${f(s)}v${f(s)}h${f(-s)}Z`;

    case "rounded": {
      const r = s * 0.28;
      return roundedRectPath(x, y, s, s, r, r, r, r);
    }

    case "extra-rounded": {
      const r = s * 0.45;
      const tl = !neighbors.top && !neighbors.left ? r : 0;
      const tr = !neighbors.top && !neighbors.right ? r : 0;
      const br = !neighbors.bottom && !neighbors.right ? r : 0;
      const bl = !neighbors.bottom && !neighbors.left ? r : 0;
      return roundedRectPath(x, y, s, s, tl, tr, br, bl);
    }

    case "dots": {
      const r = s * 0.44;
      return `M${f(cx - r)},${f(cy)}a${f(r)},${f(r)} 0 1,0 ${f(r * 2)},0a${f(r)},${f(r)} 0 1,0 ${f(-r * 2)},0`;
    }

    case "classy": {
      const r = s * 0.48;
      const tl = !neighbors.top && !neighbors.left ? r : 0;
      const br = !neighbors.bottom && !neighbors.right ? r : 0;
      return roundedRectPath(x, y, s, s, tl, 0, br, 0);
    }

    case "horizontal-bars": {
      const pad = s * 0.1;
      const h = s - pad * 2;
      const r = h / 2;
      const leftPad = neighbors.left ? 0 : pad;
      const rightPad = neighbors.right ? 0 : pad;
      const tl = neighbors.left ? 0 : r;
      const bl = neighbors.left ? 0 : r;
      const tr = neighbors.right ? 0 : r;
      const br = neighbors.right ? 0 : r;
      return roundedRectPath(
        x + leftPad,
        y + pad,
        s - leftPad - rightPad,
        h,
        tl,
        tr,
        br,
        bl
      );
    }

    case "vertical-bars": {
      const pad = s * 0.1;
      const w = s - pad * 2;
      const r = w / 2;
      const topPad = neighbors.top ? 0 : pad;
      const bottomPad = neighbors.bottom ? 0 : pad;
      const tl = neighbors.top ? 0 : r;
      const tr = neighbors.top ? 0 : r;
      const bl = neighbors.bottom ? 0 : r;
      const br = neighbors.bottom ? 0 : r;
      return roundedRectPath(
        x + pad,
        y + topPad,
        w,
        s - topPad - bottomPad,
        tl,
        tr,
        br,
        bl
      );
    }

    case "diamond": {
      const r = s * 0.48;
      return `M${f(cx)},${f(cy - r)}L${f(cx + r)},${f(cy)}L${f(cx)},${f(cy + r)}L${f(cx - r)},${f(cy)}Z`;
    }

    case "star":
      return starPath(cx, cy, s * 0.5, s * 0.22, 5);

    case "sparkle":
      return starPath(cx, cy, s * 0.5, s * 0.16, 4);

    case "plus": {
      const t = s * 0.3;
      const half = t / 2;
      const e = s * 0.04;
      return [
        `M${f(cx - half)},${f(y + e)}h${f(t)}v${f(cy - half - (y + e))}`,
        `h${f(x + s - e - (cx + half))}v${f(t)}h${f(-(x + s - e - (cx + half)))}`,
        `v${f(y + s - e - (cy + half))}h${f(-t)}v${f(-(y + s - e - (cy + half)))}`,
        `h${f(-(cx - half - (x + e)))}v${f(-t)}h${f(cx - half - (x + e))}Z`,
      ].join("");
    }

    case "cross": {
      const o = s * 0.46;
      const w = s * 0.16;
      return [
        `M${f(cx - o + w)},${f(cy - o)}L${f(cx)},${f(cy - w)}L${f(cx + o - w)},${f(cy - o)}`,
        `L${f(cx + o)},${f(cy - o + w)}L${f(cx + w)},${f(cy)}L${f(cx + o)},${f(cy + o - w)}`,
        `L${f(cx + o - w)},${f(cy + o)}L${f(cx)},${f(cy + w)}L${f(cx - o + w)},${f(cy + o)}`,
        `L${f(cx - o)},${f(cy + o - w)}L${f(cx - w)},${f(cy)}L${f(cx - o)},${f(cy - o + w)}Z`,
      ].join("");
    }

    case "heart":
      return heartPath(cx, cy, s);
  }
}

/**
 * Generates an SVG path (using fill-rule="evenodd") for a 7x7 finder pattern outer border.
 * The inner 5x5 cutout is genuinely transparent so gradients and transparent backgrounds shine through.
 */
export function buildCornerBorderPath(
  style: QrCornerBorderStyle,
  x: number,
  y: number,
  moduleSize: number
): string {
  const outer = moduleSize * 7;
  const inner = moduleSize * 5;
  const ix = x + moduleSize;
  const iy = y + moduleSize;

  const circlePath = (ox: number, oy: number, sz: number): string => {
    const r = sz / 2;
    const cx = ox + r;
    const cy = oy + r;
    return `M${f(cx - r)},${f(cy)}a${f(r)},${f(r)} 0 1,0 ${f(r * 2)},0a${f(r)},${f(r)} 0 1,0 ${f(-r * 2)},0`;
  };

  switch (style) {
    case "square":
      return (
        roundedRectPath(x, y, outer, outer, 0, 0, 0, 0) +
        " " +
        roundedRectPath(ix, iy, inner, inner, 0, 0, 0, 0)
      );

    case "circle":
      return circlePath(x, y, outer) + " " + circlePath(ix, iy, inner);

    case "rounded":
      return (
        roundedRectPath(x, y, outer, outer, moduleSize * 1.4, moduleSize * 1.4, moduleSize * 1.4, moduleSize * 1.4) +
        " " +
        roundedRectPath(ix, iy, inner, inner, moduleSize * 0.9, moduleSize * 0.9, moduleSize * 0.9, moduleSize * 0.9)
      );

    case "extra-rounded":
      return (
        roundedRectPath(x, y, outer, outer, moduleSize * 2.4, moduleSize * 2.4, moduleSize * 2.4, moduleSize * 2.4) +
        " " +
        roundedRectPath(ix, iy, inner, inner, moduleSize * 1.6, moduleSize * 1.6, moduleSize * 1.6, moduleSize * 1.6)
      );

    case "leaf":
      return (
        roundedRectPath(x, y, outer, outer, moduleSize * 3.1, 0, moduleSize * 3.1, 0) +
        " " +
        roundedRectPath(ix, iy, inner, inner, moduleSize * 2.1, 0, moduleSize * 2.1, 0)
      );

    case "leaf-alt":
      return (
        roundedRectPath(x, y, outer, outer, 0, moduleSize * 3.1, 0, moduleSize * 3.1) +
        " " +
        roundedRectPath(ix, iy, inner, inner, 0, moduleSize * 2.1, 0, moduleSize * 2.1)
      );

    case "teardrop":
      return (
        roundedRectPath(x, y, outer, outer, moduleSize * 3.3, moduleSize * 3.3, 0, moduleSize * 3.3) +
        " " +
        roundedRectPath(ix, iy, inner, inner, moduleSize * 2.3, moduleSize * 2.3, 0, moduleSize * 2.3)
      );

    case "cut": {
      const c = moduleSize * 1.4;
      const ic = moduleSize * 1.0;
      const oct = (ox: number, oy: number, sz: number, cut: number) =>
        `M${f(ox + cut)},${f(oy)}H${f(ox + sz - cut)}L${f(ox + sz)},${f(oy + cut)}V${f(oy + sz - cut)}L${f(ox + sz - cut)},${f(oy + sz)}H${f(ox + cut)}L${f(ox)},${f(oy + sz - cut)}V${f(oy + cut)}Z`;
      return oct(x, y, outer, c) + " " + oct(ix, iy, inner, ic);
    }

    case "shield":
      return (
        roundedRectPath(x, y, outer, outer, moduleSize * 0.6, moduleSize * 0.6, moduleSize * 3.0, moduleSize * 3.0) +
        " " +
        roundedRectPath(ix, iy, inner, inner, moduleSize * 0.4, moduleSize * 0.4, moduleSize * 2.0, moduleSize * 2.0)
      );

    case "frame-dot":
      return (
        roundedRectPath(x, y, outer, outer, moduleSize * 1.8, moduleSize * 0.4, moduleSize * 1.8, moduleSize * 0.4) +
        " " +
        circlePath(ix, iy, inner)
      );
  }
}

/**
 * Generates an SVG path for a 3x3 finder pattern inner center dot.
 */
export function buildCornerCenterPath(
  style: QrCornerCenterStyle,
  x: number,
  y: number,
  moduleSize: number
): string {
  const s = moduleSize * 3;
  const cx = x + s / 2;
  const cy = y + s / 2;

  switch (style) {
    case "square":
      return roundedRectPath(x, y, s, s, 0, 0, 0, 0);

    case "circle": {
      const r = s / 2;
      return `M${f(cx - r)},${f(cy)}a${f(r)},${f(r)} 0 1,0 ${f(r * 2)},0a${f(r)},${f(r)} 0 1,0 ${f(-r * 2)},0`;
    }

    case "rounded": {
      const r = moduleSize * 0.75;
      return roundedRectPath(x, y, s, s, r, r, r, r);
    }

    case "diamond": {
      const r = s * 0.5;
      return `M${f(cx)},${f(cy - r)}L${f(cx + r)},${f(cy)}L${f(cx)},${f(cy + r)}L${f(cx - r)},${f(cy)}Z`;
    }

    case "star":
      return starPath(cx, cy, s * 0.52, s * 0.24, 5);

    case "heart":
      return heartPath(cx, cy, s * 1.05);

    case "plus": {
      const t = s * 0.42;
      const half = t / 2;
      return [
        `M${f(cx - half)},${f(y)}h${f(t)}v${f(cy - half - y)}`,
        `h${f(x + s - (cx + half))}v${f(t)}h${f(-(x + s - (cx + half)))}`,
        `v${f(y + s - (cy + half))}h${f(-t)}v${f(-(y + s - (cy + half)))}`,
        `h${f(-(cx - half - x))}v${f(-t)}h${f(cx - half - x)}Z`,
      ].join("");
    }

    case "clover": {
      const r = s * 0.28;
      const off = s * 0.21;
      const c = (ox: number, oy: number) =>
        `M${f(ox - r)},${f(oy)}a${f(r)},${f(r)} 0 1,0 ${f(r * 2)},0a${f(r)},${f(r)} 0 1,0 ${f(-r * 2)},0`;
      return (
        c(cx, cy - off) +
        " " +
        c(cx + off, cy) +
        " " +
        c(cx, cy + off) +
        " " +
        c(cx - off, cy)
      );
    }

    case "leaf":
      return roundedRectPath(x, y, s, s, moduleSize * 1.35, 0, moduleSize * 1.35, 0);

    case "burst":
      return starPath(cx, cy, s * 0.52, s * 0.36, 12);
  }
}

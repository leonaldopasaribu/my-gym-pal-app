import { BODY_BASE_COLOR, BODY_HIGHLIGHT_COLOR } from './muscle-map';
import {
  SHARE_FORMATS,
  buildShareCaption,
  buildStatTiles,
  formatDistance,
  formatDuration,
  formatVolume,
  type ShareFormatId,
  type ShareSummary,
  type ShareTotals,
  type StatTile,
} from './share-card';

// ─── Themes (aligned with My Gym Pal monochrome light/dark design tokens) ────

export type ShareThemeId = 'dark' | 'light';

export interface SharePalette {
  bg: string;
  bgGlow: string;
  grid: string;
  surface: string;
  surfaceBorder: string;
  pillBg: string;
  pillBorder: string;
  text: string;
  muted: string;
  subtle: string;
  line: string;
  badgeBg: string;
  badgeBorder: string;
  badgeFg: string;
  bodyColor: string;
  highlightColors: string[];
  dark: boolean;
}

export const SHARE_THEMES: Record<ShareThemeId, SharePalette> = {
  dark: {
    bg: '#0c0c0d',
    bgGlow: 'rgba(255, 255, 255, 0.045)',
    grid: 'rgba(255, 255, 255, 0.032)',
    surface: '#141416',
    surfaceBorder: 'rgba(255, 255, 255, 0.09)',
    pillBg: 'rgba(255, 255, 255, 0.06)',
    pillBorder: 'rgba(255, 255, 255, 0.11)',
    text: '#fafafa',
    muted: '#9e9ea7',
    subtle: '#6e6e77',
    line: 'rgba(255, 255, 255, 0.09)',
    badgeBg: '#1c1c1f',
    badgeBorder: 'rgba(255, 255, 255, 0.14)',
    badgeFg: '#fafafa',
    bodyColor: BODY_BASE_COLOR,
    highlightColors: [BODY_HIGHLIGHT_COLOR, BODY_HIGHLIGHT_COLOR],
    dark: true,
  },
  light: {
    bg: '#ffffff',
    bgGlow: 'rgba(0, 0, 0, 0.028)',
    grid: 'rgba(0, 0, 0, 0.032)',
    surface: '#f8f8f9',
    surfaceBorder: 'rgba(0, 0, 0, 0.08)',
    pillBg: 'rgba(0, 0, 0, 0.045)',
    pillBorder: 'rgba(0, 0, 0, 0.09)',
    text: '#141416',
    muted: '#6b6b73',
    subtle: '#9a9aa2',
    line: 'rgba(0, 0, 0, 0.08)',
    badgeBg: '#141416',
    badgeBorder: 'rgba(0, 0, 0, 0.12)',
    badgeFg: '#fafafa',
    bodyColor: '#d4d4d8',
    highlightColors: [BODY_HIGHLIGHT_COLOR, BODY_HIGHLIGHT_COLOR],
    dark: false,
  },
};

export const SHARE_THEME_IDS: ShareThemeId[] = ['dark', 'light'];

/** Colors handed to the body map so the PNG matches the card theme. */
export function bodyMapColors(themeId: ShareThemeId) {
  const palette = SHARE_THEMES[themeId];
  return {
    bodyColor: palette.bodyColor,
    highlightedColors: palette.highlightColors,
  };
}

// ─── Fonts ───────────────────────────────────────────────────────────────────

const FONT_DISPLAY = '"Space Grotesk", Inter, system-ui, sans-serif';
const FONT_SANS = 'Inter, system-ui, sans-serif';
const FONT_MONO = '"JetBrains Mono", ui-monospace, monospace';

async function ensureFonts(): Promise<void> {
  const fonts = document.fonts;
  if (!fonts?.load) return;
  try {
    await Promise.all([
      fonts.load(`700 96px ${FONT_DISPLAY}`),
      fonts.load(`700 56px ${FONT_DISPLAY}`),
      fonts.load(`600 32px ${FONT_DISPLAY}`),
      fonts.load(`600 24px ${FONT_MONO}`),
      fonts.load(`500 24px ${FONT_MONO}`),
      fonts.load(`500 28px ${FONT_SANS}`),
      fonts.load(`600 28px ${FONT_SANS}`),
    ]);
    await fonts.ready;
  } catch {
    // Font loading is best-effort — canvas falls back to system fonts.
  }
}

// ─── SVG → raster ────────────────────────────────────────────────────────────

/** Serialize a rendered body map `<svg>` so it can be drawn into a canvas. */
export function serializeBodySvg(
  svg: SVGSVGElement,
  width: number,
  height: number
): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', `${width}`);
  clone.setAttribute('height', `${height}`);
  clone.removeAttribute('class');
  clone.querySelectorAll('polygon').forEach((polygon) => {
    const style = polygon.getAttribute('style') ?? '';
    polygon.setAttribute('style', style.replace(/cursor:[^;]*;?/g, ''));
  });
  return new XMLSerializer().serializeToString(clone);
}

export function svgToImage(markup: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error('Could not rasterize the muscle map.'));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  });
}

// ─── Export helpers ──────────────────────────────────────────────────────────

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = 'image/png'
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not export the image.'));
    }, type);
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

/**
 * Opens the native share sheet (Instagram, WhatsApp, …) when file sharing is
 * supported, otherwise downloads the PNG so it can be posted manually.
 */
export async function shareOrDownloadImage(
  blob: Blob,
  filename: string,
  caption: string
): Promise<ShareOutcome> {
  const file = new File([blob], filename, { type: blob.type || 'image/png' });

  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: caption, title: filename });
      return 'shared';
    } catch (error) {
      if ((error as DOMException)?.name === 'AbortError') return 'cancelled';
    }
  }

  downloadBlob(blob, filename);
  return 'downloaded';
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      textarea.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

// ─── Draw helpers ────────────────────────────────────────────────────────────

type Px = (value: number) => number;

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number,
  align: 'left' | 'center' | 'right' = 'left'
) {
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';

  const chars = text.split('');
  const width =
    chars.reduce((sum, char) => sum + ctx.measureText(char).width, 0) +
    tracking * Math.max(0, chars.length - 1);
  let cursor =
    align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;

  chars.forEach((char) => {
    ctx.fillText(char, cursor, y);
    cursor += ctx.measureText(char).width + tracking;
  });

  ctx.textAlign = prevAlign;
}

function trackedWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  tracking: number
): number {
  const chars = text.split('');
  if (!chars.length) return 0;
  return (
    chars.reduce((sum, char) => sum + ctx.measureText(char).width, 0) +
    tracking * (chars.length - 1)
  );
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  words.forEach((word) => {
    const candidate = current ? `${current} ${word}` : word;
    if (current && ctx.measureText(candidate).width > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  });

  if (current) lines.push(current);
  return lines;
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result.trim()}…`;
}

function hLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number
) {
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
}

function vLine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y1: number,
  y2: number
) {
  ctx.beginPath();
  ctx.moveTo(x, y1);
  ctx.lineTo(x, y2);
  ctx.stroke();
}

/** Minimalist backdrop matching the app header & auth page visual language. */
function drawBackground(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  palette: SharePalette,
  px: Px
) {
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, W, H);

  // Whisper-thin architectural grid across the top band
  ctx.save();
  const gridHeight = Math.min(H * 0.42, px(540));
  ctx.strokeStyle = palette.grid;
  ctx.lineWidth = px(1.5);
  const step = px(64);
  for (let gx = step; gx < W; gx += step) {
    vLine(ctx, gx, 0, gridHeight);
  }
  for (let gy = step; gy < gridHeight; gy += step) {
    hLine(ctx, 0, W, gy);
  }

  // Smooth fade-out mask at bottom of the grid
  const fade = ctx.createLinearGradient(0, gridHeight * 0.4, 0, gridHeight);
  fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  fade.addColorStop(1, palette.bg);
  ctx.fillStyle = fade;
  ctx.fillRect(0, gridHeight * 0.4, W, gridHeight * 0.62);
  ctx.restore();

  // Subtle soft glow near top-left (same as body radial gradient in index.css)
  const topGlow = ctx.createRadialGradient(W * 0.2, 0, 0, W * 0.2, 0, W * 0.85);
  topGlow.addColorStop(0, palette.bgGlow);
  topGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, H);
}

/** Authentic minimalist monochrome dumbbell badge matching AppHeader. */
function drawBrandMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  palette: SharePalette,
  px: Px
) {
  roundRect(ctx, x, y, size, size, size * 0.3);
  ctx.fillStyle = palette.badgeBg;
  ctx.fill();
  ctx.strokeStyle = palette.badgeBorder;
  ctx.lineWidth = px(2);
  ctx.stroke();

  // Crisp centered dumbbell glyph
  const cx = x + size / 2;
  const cy = y + size / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = palette.badgeFg;
  ctx.strokeStyle = palette.badgeFg;
  ctx.lineCap = 'round';

  // Center bar
  ctx.lineWidth = Math.max(2, size * 0.085);
  ctx.beginPath();
  ctx.moveTo(-size * 0.24, 0);
  ctx.lineTo(size * 0.24, 0);
  ctx.stroke();

  // Inner plates
  const innerW = size * 0.085;
  const innerH = size * 0.34;
  roundRect(ctx, -size * 0.23, -innerH / 2, innerW, innerH, innerW / 2);
  ctx.fill();
  roundRect(ctx, size * 0.23 - innerW, -innerH / 2, innerW, innerH, innerW / 2);
  ctx.fill();

  // Outer plates
  const outerW = size * 0.075;
  const outerH = size * 0.22;
  roundRect(ctx, -size * 0.32, -outerH / 2, outerW, outerH, outerW / 2);
  ctx.fill();
  roundRect(ctx, size * 0.32 - outerW, -outerH / 2, outerW, outerH, outerW / 2);
  ctx.fill();

  ctx.restore();
}

/** Draws "My Gym Pal" in the same subtle tonal cadence as AppHeader. */
function drawBrandWordmark(
  ctx: CanvasRenderingContext2D,
  x: number,
  baselineY: number,
  fontSize: number,
  palette: SharePalette,
  px: Px
) {
  ctx.font = `700 ${px(fontSize)}px ${FONT_DISPLAY}`;
  const gap = px(6);
  let cursor = x;

  const segments = [
    { text: 'My', color: palette.text },
    { text: 'Gym', color: palette.muted },
    { text: 'Pal', color: palette.text },
  ];

  segments.forEach((segment, index) => {
    ctx.fillStyle = segment.color;
    ctx.fillText(segment.text, cursor, baselineY);
    cursor += ctx.measureText(segment.text).width;
    if (index < segments.length - 1) cursor += gap;
  });
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
  label: string,
  palette: SharePalette,
  px: Px,
  align: 'left' | 'right' = 'left'
): number {
  const padX = px(18);
  const tracking = px(2.2);
  ctx.font = `500 ${px(17)}px ${FONT_MONO}`;
  const text = label.toUpperCase();
  const textW = trackedWidth(ctx, text, tracking);
  const width = padX * 2 + textW;
  const drawX = align === 'right' ? x - width : x;

  roundRect(ctx, drawX, y, width, h, h / 2);
  ctx.fillStyle = palette.pillBg;
  ctx.fill();
  ctx.strokeStyle = palette.pillBorder;
  ctx.lineWidth = px(1.5);
  ctx.stroke();

  ctx.fillStyle = palette.text;
  drawTracked(ctx, text, drawX + padX, y + h / 2 + px(6), tracking);
  return width;
}

/** Clean unified metrics strip with subtle vertical hairlines (no fake progress bars). */
function drawMetricsStrip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tiles: StatTile[],
  palette: SharePalette,
  px: Px
) {
  const radius = px(24);
  roundRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = palette.surface;
  ctx.fill();
  ctx.strokeStyle = palette.surfaceBorder;
  ctx.lineWidth = px(1.5);
  ctx.stroke();

  const colW = w / tiles.length;
  const valueSize = tiles.length >= 4 ? 42 : 48;

  tiles.forEach((tile, index) => {
    const colX = x + index * colW;
    if (index > 0) {
      ctx.strokeStyle = palette.line;
      ctx.lineWidth = px(1.5);
      vLine(ctx, colX, y + px(24), y + h - px(24));
    }

    const padX = px(26);
    const maxW = colW - padX * 2;

    ctx.fillStyle = palette.muted;
    ctx.font = `500 ${px(16)}px ${FONT_MONO}`;
    drawTracked(
      ctx,
      tile.label.toUpperCase(),
      colX + padX,
      y + px(40),
      px(2.4)
    );

    let size = valueSize;
    ctx.font = `700 ${px(size)}px ${FONT_DISPLAY}`;
    while (size > 24 && ctx.measureText(tile.value).width > maxW) {
      size -= 2;
      ctx.font = `700 ${px(size)}px ${FONT_DISPLAY}`;
    }

    ctx.fillStyle = palette.text;
    ctx.fillText(tile.value, colX + padX, y + h - px(30));
  });
}

// ─── Card renderer ───────────────────────────────────────────────────────────

export interface RenderShareCardOptions {
  summary: ShareSummary;
  formatId: ShareFormatId;
  themeId: ShareThemeId;
  streak?: number;
  /** Rendered body maps — expected order: anterior, then posterior. */
  bodySvgs: SVGSVGElement[];
  fileName: string;
}

export interface RenderedShareCard {
  canvas: HTMLCanvasElement;
  blob: Blob;
  filename: string;
  caption: string;
}

const VIEW_LABELS = ['FRONT', 'BACK'];

function isCardioDay(totals: ShareTotals): boolean {
  return (
    totals.volume === 0 && (totals.distanceKm > 0 || totals.durationMinutes > 0)
  );
}

/** Compact, high-signal stat strip (max 4 metrics). */
function buildCleanMetrics(summary: ShareSummary, streak?: number): StatTile[] {
  const totals = summary.totals;
  if (!summary.hasWorkout) {
    return streak && streak > 0
      ? [
          { label: 'Status', value: 'Recovery' },
          { label: 'Streak', value: `${streak}d` },
        ]
      : [{ label: 'Status', value: 'Rest day' }];
  }

  if (isCardioDay(totals)) {
    return buildStatTiles(summary, streak).slice(0, 4);
  }

  const metrics: StatTile[] = [];
  if (totals.volume > 0) {
    metrics.push({ label: 'Volume', value: formatVolume(totals.volume) });
  } else if (totals.reps > 0) {
    metrics.push({ label: 'Reps', value: `${totals.reps}` });
  }
  metrics.push({ label: 'Sets', value: `${totals.sets}` });
  if (totals.topWeight > 0) {
    metrics.push({ label: 'Top set', value: `${totals.topWeight}kg` });
  } else {
    metrics.push({ label: 'Exercises', value: `${totals.exercises}` });
  }
  if (streak && streak > 0) {
    metrics.push({ label: 'Streak', value: `${streak}d` });
  } else if (totals.durationMinutes > 0) {
    metrics.push({
      label: 'Duration',
      value: formatDuration(totals.durationMinutes),
    });
  } else if (metrics.length < 4 && totals.topWeight > 0) {
    metrics.push({ label: 'Exercises', value: `${totals.exercises}` });
  }

  return metrics.slice(0, 4);
}

interface BodyStageOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  px: Px;
  palette: SharePalette;
  bodySvgs: SVGSVGElement[];
  groups: { group: string; sets: number }[];
}

/** Clean monochrome body-map stage — no dot grids, hatch lines, or HUD brackets. */
async function drawBodyStage(
  ctx: CanvasRenderingContext2D,
  { x, y, w, h, px, palette, bodySvgs, groups }: BodyStageOptions
) {
  const radius = px(28);
  roundRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = palette.surface;
  ctx.fill();
  ctx.strokeStyle = palette.surfaceBorder;
  ctx.lineWidth = px(1.5);
  ctx.stroke();

  const svgs = bodySvgs.slice(0, 2);
  const showPills = groups.length > 0 && h >= px(420);
  const pillAreaH = showPills ? px(68) : px(16);
  const labelH = px(32);
  const topPad = px(36);
  const figureGap = px(72);
  const available = h - topPad - labelH - pillAreaH - px(16);

  const figureH = Math.max(px(140), Math.min(available, px(620)));
  const figureW = figureH / 2;
  const totalW = figureW * svgs.length + figureGap * (svgs.length - 1);
  const startX = x + (w - totalW) / 2;
  const figureTop = y + topPad + Math.max(0, (available - figureH) / 2);

  const images = await Promise.all(
    svgs.map((svg) =>
      svgToImage(
        serializeBodySvg(svg, Math.round(figureW), Math.round(figureH))
      )
    )
  );

  images.forEach((image, index) => {
    const fx = startX + index * (figureW + figureGap);
    ctx.drawImage(image, fx, figureTop, figureW, figureH);
    ctx.fillStyle = palette.subtle;
    ctx.font = `500 ${px(16)}px ${FONT_MONO}`;
    drawTracked(
      ctx,
      VIEW_LABELS[index] ?? '',
      fx + figureW / 2,
      figureTop + figureH + px(26),
      px(3.5),
      'center'
    );
  });

  if (showPills) {
    const pillH = px(36);
    const pillY = y + h - pillH - px(24);
    const gap = px(10);
    const labels = groups
      .slice(0, 4)
      .map((entry) => `${entry.group} · ${entry.sets}`);

    // Measure total pill row width so we can center them cleanly
    ctx.font = `500 ${px(17)}px ${FONT_MONO}`;
    const widths = labels.map(
      (label) => px(36) + trackedWidth(ctx, label.toUpperCase(), px(2.2))
    );
    const maxRowW = w - px(56);
    const fitted: { label: string; width: number }[] = [];
    let runningW = 0;
    labels.forEach((label, index) => {
      const nextW = (fitted.length ? gap : 0) + widths[index];
      if (runningW + nextW <= maxRowW) {
        fitted.push({ label, width: widths[index] });
        runningW += nextW;
      }
    });

    let cursor = x + (w - runningW) / 2;
    fitted.forEach((item) => {
      drawPill(ctx, cursor, pillY, pillH, item.label, palette, px, 'left');
      cursor += item.width + gap;
    });
  }
}

function drawRestStage(
  ctx: CanvasRenderingContext2D,
  {
    x,
    y,
    w,
    h,
    px,
    palette,
  }: Pick<BodyStageOptions, 'x' | 'y' | 'w' | 'h' | 'px' | 'palette'>
) {
  const radius = px(28);
  roundRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = palette.surface;
  ctx.fill();
  ctx.strokeStyle = palette.surfaceBorder;
  ctx.lineWidth = px(1.5);
  ctx.stroke();

  const cx = x + w / 2;
  const cy = y + h / 2;

  ctx.fillStyle = palette.subtle;
  ctx.font = `500 ${px(17)}px ${FONT_MONO}`;
  drawTracked(ctx, 'RECOVERY', cx, cy - px(26), px(4), 'center');

  ctx.textAlign = 'center';
  ctx.fillStyle = palette.text;
  ctx.font = `700 ${px(44)}px ${FONT_DISPLAY}`;
  ctx.fillText('Rest & recover', cx, cy + px(28));

  ctx.fillStyle = palette.muted;
  ctx.font = `500 ${px(22)}px ${FONT_SANS}`;
  ctx.fillText('No session logged for this day yet.', cx, cy + px(68));
  ctx.textAlign = 'left';
}

/** Minimal top-exercises list shown only on tall Story cards. */
function drawExerciseHighlights(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  exercises: ShareSummary['exercises'],
  palette: SharePalette,
  px: Px
): number {
  const visible = exercises.slice(0, 3);
  if (!visible.length) return y;

  const rowH = px(58);
  const remaining = Math.max(0, exercises.length - visible.length);
  const totalH = visible.length * rowH + (remaining > 0 ? px(38) : 0);

  roundRect(ctx, x, y, w, totalH + px(20), px(22));
  ctx.fillStyle = palette.surface;
  ctx.fill();
  ctx.strokeStyle = palette.surfaceBorder;
  ctx.lineWidth = px(1.5);
  ctx.stroke();

  const padX = px(28);
  visible.forEach((entry, index) => {
    const rowY = y + px(10) + index * rowH;
    if (index > 0) {
      ctx.strokeStyle = palette.line;
      ctx.lineWidth = px(1.5);
      hLine(ctx, x + padX, x + w - padX, rowY);
    }

    const baseline = rowY + rowH / 2 + px(8);

    ctx.fillStyle = palette.muted;
    ctx.font = `500 ${px(20)}px ${FONT_MONO}`;
    const detailW = ctx.measureText(entry.detail).width;
    ctx.textAlign = 'right';
    ctx.fillText(entry.detail, x + w - padX, baseline);
    ctx.textAlign = 'left';

    const maxNameW = w - padX * 2 - detailW - px(24);
    ctx.fillStyle = palette.text;
    ctx.font = `600 ${px(23)}px ${FONT_SANS}`;
    ctx.fillText(fitText(ctx, entry.name, maxNameW), x + padX, baseline);
  });

  if (remaining > 0) {
    ctx.fillStyle = palette.subtle;
    ctx.font = `500 ${px(17)}px ${FONT_MONO}`;
    drawTracked(
      ctx,
      `+${remaining} MORE EXERCISE${remaining > 1 ? 'S' : ''}`,
      x + padX,
      y + px(10) + visible.length * rowH + px(22),
      px(2.4)
    );
  }

  return y + totalH + px(20);
}

export async function renderShareCard({
  summary,
  formatId,
  themeId,
  streak,
  bodySvgs,
  fileName,
}: RenderShareCardOptions): Promise<RenderedShareCard> {
  const format = SHARE_FORMATS[formatId];
  const palette = SHARE_THEMES[themeId];
  const { width: W, height: H } = format;
  const s = W / 1080;
  const px = (value: number) => value * s;

  const isStory = H >= 1600;
  const isSquare = H <= 1150;
  const padding = px(isSquare ? 56 : 68);
  const contentW = W - padding * 2;

  await ensureFonts();

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported in this browser.');

  ctx.textAlign = 'left';
  drawBackground(ctx, W, H, palette, px);

  // ── 1. Header: Authentic My Gym Pal brand mark + date ─────────────────────
  let y = padding;
  const markSize = px(isSquare ? 46 : 52);
  drawBrandMark(ctx, padding, y, markSize, palette, px);
  drawBrandWordmark(
    ctx,
    padding + markSize + px(16),
    y + markSize * 0.68,
    isSquare ? 28 : 31,
    palette,
    px
  );

  ctx.fillStyle = palette.muted;
  ctx.font = `500 ${px(isSquare ? 18 : 20)}px ${FONT_MONO}`;
  drawTracked(
    ctx,
    summary.shortDate.toUpperCase(),
    W - padding,
    y + markSize * 0.66,
    px(2.2),
    'right'
  );

  y += markSize + px(isSquare ? 22 : 28);
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = px(1.5);
  hLine(ctx, padding, W - padding, y);
  y += px(isSquare ? 28 : 38);

  // ── 2. Focus Headline + subtle session/streak eyebrow ─────────────────────
  const eyebrow = summary.hasWorkout
    ? isCardioDay(summary.totals)
      ? 'CARDIO SESSION'
      : 'WORKOUT LOG'
    : 'REST DAY';

  ctx.fillStyle = palette.muted;
  ctx.font = `500 ${px(17)}px ${FONT_MONO}`;
  drawTracked(ctx, eyebrow, padding, y + px(16), px(3.5));

  if (streak && streak > 0) {
    drawPill(
      ctx,
      W - padding,
      y - px(6),
      px(36),
      `${streak}D STREAK`,
      palette,
      px,
      'right'
    );
  }

  y += px(isSquare ? 34 : 42);

  const headline = summary.hasWorkout ? summary.focusLabel : 'Rest & recover';
  const headlineSize = isSquare ? 56 : isStory ? 74 : 64;
  ctx.fillStyle = palette.text;
  ctx.font = `700 ${px(headlineSize)}px ${FONT_DISPLAY}`;
  const headlineLines = wrapLines(ctx, headline, contentW).slice(0, 2);
  headlineLines.forEach((line) => {
    y += px(Math.round(headlineSize * 1.1));
    ctx.fillText(line, padding, y);
  });

  // Subtle summary subtitle line (only when workout exists)
  if (summary.hasWorkout) {
    const bits: string[] = [];
    if (summary.totals.exercises > 0) {
      bits.push(
        `${summary.totals.exercises} ${
          summary.totals.exercises === 1 ? 'exercise' : 'exercises'
        }`
      );
    }
    if (summary.totals.reps > 0) {
      bits.push(`${summary.totals.reps.toLocaleString('en-US')} reps`);
    }
    if (summary.totals.distanceKm > 0) {
      bits.push(formatDistance(summary.totals.distanceKm));
    }
    if (bits.length) {
      y += px(34);
      ctx.fillStyle = palette.muted;
      ctx.font = `500 ${px(isSquare ? 20 : 22)}px ${FONT_SANS}`;
      ctx.fillText(fitText(ctx, bits.join(' · '), contentW), padding, y);
    }
  }

  y += px(isSquare ? 26 : 36);

  // ── 3. Reserve bottom space (footer + metrics strip + optional Story list) ─
  ctx.font = `500 ${px(22)}px ${FONT_SANS}`;
  const noteLines = summary.note
    ? wrapLines(ctx, `“${summary.note}”`, contentW).slice(0, 2)
    : [];
  const noteH = noteLines.length ? noteLines.length * px(32) + px(18) : 0;
  const footerLineH = px(44);
  const footerTop = H - padding - footerLineH - noteH;

  const metrics = buildCleanMetrics(summary, streak);
  const metricsH = px(isSquare ? 116 : 132);
  const sectionGap = px(isSquare ? 20 : 26);

  // Optional clean top-3 exercises list ONLY on tall Story cards
  const showExerciseList = isStory && summary.exercises.length > 0;
  const visibleExCount = Math.min(3, summary.exercises.length);
  const exExtra = summary.exercises.length > 3 ? px(38) : 0;
  const exerciseListH = showExerciseList
    ? visibleExCount * px(58) + exExtra + px(20)
    : 0;

  const bottomStackH =
    sectionGap +
    metricsH +
    (showExerciseList ? sectionGap + exerciseListH : 0) +
    sectionGap;

  const stageTop = y;
  const stageH = Math.max(
    px(isSquare ? 240 : 340),
    footerTop - bottomStackH - stageTop
  );

  // ── 4. Body Map Stage ─────────────────────────────────────────────────────
  const displayGroups = summary.groups
    .filter((entry) => entry.group !== 'Other')
    .slice(0, 4);

  if (summary.hasWorkout) {
    await drawBodyStage(ctx, {
      x: padding,
      y: stageTop,
      w: contentW,
      h: stageH,
      px,
      palette,
      bodySvgs,
      groups: displayGroups,
    });
  } else {
    drawRestStage(ctx, {
      x: padding,
      y: stageTop,
      w: contentW,
      h: stageH,
      px,
      palette,
    });
  }

  // ── 5. Metrics Strip & optional Story exercise highlights ─────────────────
  let cursorY = stageTop + stageH + sectionGap;
  drawMetricsStrip(
    ctx,
    padding,
    cursorY,
    contentW,
    metricsH,
    metrics,
    palette,
    px
  );
  cursorY += metricsH + sectionGap;

  if (showExerciseList) {
    drawExerciseHighlights(
      ctx,
      padding,
      cursorY,
      contentW,
      summary.exercises,
      palette,
      px
    );
  }

  // ── 6. Minimal Footer ─────────────────────────────────────────────────────
  let footerY = footerTop;
  if (noteLines.length) {
    ctx.fillStyle = palette.muted;
    ctx.font = `500 ${px(22)}px ${FONT_SANS}`;
    noteLines.forEach((line) => {
      footerY += px(32);
      ctx.fillText(line, padding, footerY);
    });
    footerY += px(18);
  }

  ctx.strokeStyle = palette.line;
  ctx.lineWidth = px(1.5);
  hLine(ctx, padding, W - padding, footerY);

  const footTextY = footerY + px(34);
  ctx.fillStyle = palette.subtle;
  ctx.font = `500 ${px(16)}px ${FONT_MONO}`;
  drawTracked(ctx, 'PROGRESSIVE OVERLOAD, LOGGED', padding, footTextY, px(2.5));
  drawTracked(ctx, 'MYGYMPAL', W - padding, footTextY, px(2.5), 'right');

  return {
    canvas,
    blob: await canvasToBlob(canvas),
    filename: fileName,
    caption: buildShareCaption(summary, streak),
  };
}

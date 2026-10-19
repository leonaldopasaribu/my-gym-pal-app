import {
  SHARE_FORMATS,
  buildShareCaption,
  buildStatTiles,
  formatDistance,
  formatDuration,
  type ShareFormatId,
  type ShareSummary,
  type ShareTotals,
  type StatTile,
} from './share-card';

// ─── Themes ──────────────────────────────────────────────────────────────────

/**
 * The **carbon** (dark) theme is the flagship — deep graphite background, warm
 * amber accent and cyan rim light, tuned to feel like a Garmin data screen.
 * **volt** is the loud, sporty 2026 sibling and **light** keeps the clean
 * monochrome look for bright feeds.
 */
export type ShareThemeId = 'dark' | 'light' | 'volt';

export interface SharePalette {
  /** Base background colour. */
  bg: string;
  /** Second stop of the diagonal background gradient. */
  bgAlt: string;
  /** Radial accent bloom behind the hero metric (rgba). */
  glow: string;
  /** Cool secondary bloom anchoring the bottom of the card (rgba). */
  glowSoft: string;
  /** Micro grid lines. */
  grid: string;
  /** Dots inside the body-map panel. */
  gridDot: string;
  /** Edge darkening for depth (rgba). */
  vignette: string;
  text: string;
  subtext: string;
  /** Hairline separators. */
  line: string;
  /** Panel / card fill. */
  panel: string;
  /** Panel / card border. */
  panelBorder: string;
  accent: string;
  /** Secondary accent used for gradients (rule, ring, glow). */
  accentAlt: string;
  /** Text drawn on top of an accent fill. */
  accentText: string;
  bodyColor: string;
  highlightColors: string[];
  /** True for dark backgrounds — flips the speckle overlay. */
  dark: boolean;
}

export const SHARE_THEMES: Record<ShareThemeId, SharePalette> = {
  dark: {
    bg: '#07080b',
    bgAlt: '#101319',
    glow: 'rgba(255, 122, 26, 0.30)',
    glowSoft: 'rgba(56, 189, 248, 0.16)',
    grid: 'rgba(255, 255, 255, 0.035)',
    gridDot: 'rgba(255, 255, 255, 0.07)',
    vignette: 'rgba(0, 0, 0, 0.55)',
    text: '#f8fafc',
    subtext: '#8c93a1',
    line: 'rgba(255, 255, 255, 0.09)',
    panel: 'rgba(255, 255, 255, 0.035)',
    panelBorder: 'rgba(255, 255, 255, 0.11)',
    accent: '#ff7a1a',
    accentAlt: '#ff2d55',
    accentText: '#0a0a0b',
    bodyColor: '#333844',
    highlightColors: ['#ffd08a', '#ff9433', '#ff5e00'],
    dark: true,
  },
  light: {
    bg: '#f4f6f9',
    bgAlt: '#ffffff',
    glow: 'rgba(255, 122, 26, 0.18)',
    glowSoft: 'rgba(56, 189, 248, 0.12)',
    grid: 'rgba(10, 12, 16, 0.035)',
    gridDot: 'rgba(10, 12, 16, 0.07)',
    vignette: 'rgba(12, 14, 20, 0.10)',
    text: '#0a0c11',
    subtext: '#5a6272',
    line: 'rgba(10, 12, 16, 0.10)',
    panel: 'rgba(255, 255, 255, 0.75)',
    panelBorder: 'rgba(10, 12, 16, 0.10)',
    accent: '#ea580c',
    accentAlt: '#f59e0b',
    accentText: '#ffffff',
    bodyColor: '#d5dae2',
    highlightColors: ['#fdba74', '#fb923c', '#f97316'],
    dark: false,
  },
  volt: {
    bg: '#04070a',
    bgAlt: '#0a1512',
    glow: 'rgba(198, 255, 0, 0.22)',
    glowSoft: 'rgba(0, 229, 255, 0.20)',
    grid: 'rgba(214, 255, 170, 0.05)',
    gridDot: 'rgba(214, 255, 170, 0.09)',
    vignette: 'rgba(0, 0, 0, 0.60)',
    text: '#f4ffe4',
    subtext: '#9fb08f',
    line: 'rgba(214, 255, 170, 0.12)',
    panel: 'rgba(198, 255, 0, 0.045)',
    panelBorder: 'rgba(214, 255, 170, 0.16)',
    accent: '#c6ff00',
    accentAlt: '#00e5ff',
    accentText: '#04070a',
    bodyColor: '#2b3a33',
    highlightColors: ['#eaff8a', '#b8ff2e', '#7cff00'],
    dark: true,
  },
};

export const SHARE_THEME_IDS: ShareThemeId[] = ['dark', 'volt', 'light'];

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
      fonts.load(`700 168px ${FONT_DISPLAY}`),
      fonts.load(`700 96px ${FONT_DISPLAY}`),
      fonts.load(`700 40px ${FONT_DISPLAY}`),
      fonts.load(`600 32px ${FONT_MONO}`),
      fonts.load(`500 32px ${FONT_MONO}`),
      fonts.load(`500 32px ${FONT_SANS}`),
      fonts.load(`600 32px ${FONT_SANS}`),
      fonts.load(`italic 500 32px ${FONT_SANS}`),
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
    // Fallback for browsers/contexts without the async clipboard API.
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

/** Letter-spaced uppercase label (canvas has no reliable tracking support). */
function drawTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number,
  align: 'left' | 'center' | 'right' = 'left'
) {
  // Manual alignment below — canvas alignment must stay 'left' here.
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

/** Truncates with an ellipsis so long exercise names never break the layout. */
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

/** HUD-style corner brackets, like a Garmin data screen. */
function drawCorners(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  len: number
) {
  ctx.beginPath();
  // top-left
  ctx.moveTo(x, y + len);
  ctx.lineTo(x, y);
  ctx.lineTo(x + len, y);
  // top-right
  ctx.moveTo(x + w - len, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + len);
  // bottom-right
  ctx.moveTo(x + w, y + h - len);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w - len, y + h);
  // bottom-left
  ctx.moveTo(x + len, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + h - len);
  ctx.stroke();
}

/** Splits "12,400 kg" into a big number and a small unit. */
function splitValue(value: string): { num: string; unit: string } {
  const match = value.match(/^([\d.,:]+)\s*(.*)$/);
  if (!match) return { num: value, unit: '' };
  return { num: match[1], unit: match[2] };
}

// ─── Decoration helpers (Garmin-inspired HUD) ────────────────────────────────

type Px = (value: number) => number;

/** Sporty accent ramp used for the muscle-split bar and legend chips. */
const GROUP_COLORS = [
  '#ff7a1a',
  '#38bdf8',
  '#34d399',
  '#facc15',
  '#ef4444',
  '#a78bfa',
  '#fb7185',
  '#22d3ee',
];

export function groupColor(index: number): string {
  return GROUP_COLORS[index % GROUP_COLORS.length];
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

/** Deterministic speckle so repeated renders (preview vs share) match. */
function drawSpeckle(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  palette: SharePalette,
  px: Px
) {
  let seed = 20260119;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  ctx.fillStyle = palette.dark
    ? 'rgba(255, 255, 255, 0.05)'
    : 'rgba(10, 12, 16, 0.05)';
  const count = Math.round((W * H) / 2400);
  for (let i = 0; i < count; i += 1) {
    ctx.fillRect(rand() * W, rand() * H, px(2), px(2));
  }
}

/** Layered backdrop: gradient, dual bloom, grid, hatch and vignette. */
function drawBackground(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  palette: SharePalette,
  px: Px
) {
  const base = ctx.createLinearGradient(0, 0, W, H);
  base.addColorStop(0, palette.bg);
  base.addColorStop(1, palette.bgAlt);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  const bloom = ctx.createRadialGradient(
    W * 0.84,
    H * 0.04,
    0,
    W * 0.84,
    H * 0.04,
    W * 0.85
  );
  bloom.addColorStop(0, palette.glow);
  bloom.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, W, H);

  const bloomSoft = ctx.createRadialGradient(
    W * 0.08,
    H * 1.02,
    0,
    W * 0.08,
    H * 1.02,
    W * 0.72
  );
  bloomSoft.addColorStop(0, palette.glowSoft);
  bloomSoft.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bloomSoft;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.strokeStyle = palette.grid;
  ctx.lineWidth = px(1.5);
  const gap = px(96);
  const inset = px(24);
  for (let gx = gap; gx < W - inset; gx += gap)
    vLine(ctx, gx, inset, H - inset);
  for (let gy = gap; gy < H - inset; gy += gap)
    hLine(ctx, inset, W - inset, gy);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = px(3);
  for (let i = 0; i < 7; i += 1) {
    const off = i * px(34);
    ctx.beginPath();
    ctx.moveTo(W * 0.72 + off, -px(20));
    ctx.lineTo(W + off, H * 0.34);
    ctx.stroke();
  }
  ctx.restore();

  drawSpeckle(ctx, W, H, palette, px);

  const vignette = ctx.createRadialGradient(
    W / 2,
    H * 0.38,
    W * 0.2,
    W / 2,
    H * 0.38,
    W * 1.15
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, palette.vignette);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
}

/** Thin rounded frame inset from the artboard edge. */
function drawFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  palette: SharePalette,
  px: Px
) {
  const inset = px(22);
  ctx.strokeStyle = palette.panelBorder;
  ctx.lineWidth = px(2);
  roundRect(ctx, inset, inset, W - inset * 2, H - inset * 2, px(36));
  ctx.stroke();
}

/** Rounded-square brand badge with a chevron mark. */
function drawLogoBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  palette: SharePalette,
  px: Px
) {
  const gradient = ctx.createLinearGradient(x, y, x + size, y + size);
  gradient.addColorStop(0, palette.accent);
  gradient.addColorStop(1, palette.accentAlt);
  ctx.fillStyle = gradient;
  roundRect(ctx, x, y, size, size, size * 0.3);
  ctx.fill();

  const u = size / 10;
  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.fillStyle = palette.accentText;
  ctx.beginPath();
  ctx.moveTo(-u * 1.7, -u * 2.7);
  ctx.lineTo(-u * 0.1, -u * 2.7);
  ctx.lineTo(u * 1.9, 0);
  ctx.lineTo(-u * 0.1, u * 2.7);
  ctx.lineTo(-u * 1.7, u * 2.7);
  ctx.lineTo(u * 0.4, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

interface ChipOptions {
  px: Px;
  palette: SharePalette;
  /** Optional leading dot colour (accent / accentAlt). */
  dot?: string;
  /** Fill the chip with the accent colour instead of the panel colour. */
  filled?: boolean;
}

/** Pill-shaped status chip. Returns the width so chips can be laid in a row. */
function drawChip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
  label: string,
  { px, palette, dot, filled }: ChipOptions
): number {
  const padX = px(20);
  const tracking = px(3);
  ctx.font = `600 ${px(19)}px ${FONT_MONO}`;
  const text = label.toUpperCase();
  const textW = trackedWidth(ctx, text, tracking);
  const dotW = dot ? px(18) : 0;
  const width = padX * 2 + dotW + textW;

  roundRect(ctx, x, y, width, h, h / 2);
  ctx.fillStyle = filled ? palette.accent : palette.panel;
  ctx.fill();
  if (!filled) {
    ctx.strokeStyle = palette.panelBorder;
    ctx.lineWidth = px(2);
    ctx.stroke();
  }

  const baseline = y + h / 2 + px(6);
  if (dot) {
    ctx.fillStyle = dot;
    ctx.beginPath();
    ctx.arc(x + padX + px(5), y + h / 2, px(5), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = filled ? palette.accentText : palette.text;
  drawTracked(ctx, text, x + padX + dotW, baseline, tracking);
  return width;
}

/** Circular gauge — Garmin signature progress ring with tick marks. */
function drawRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  thickness: number,
  progress: number,
  palette: SharePalette,
  px: Px,
  value: string,
  label: string
) {
  ctx.save();
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = px(2);
  for (let i = 0; i < 36; i += 1) {
    const angle = (i / 36) * Math.PI * 2;
    const inner = r + thickness * 1.5;
    const outer = inner + (i % 3 === 0 ? px(10) : px(5));
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    ctx.stroke();
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = thickness;
  ctx.strokeStyle = palette.line;
  ctx.stroke();

  const start = -Math.PI / 2;
  const clamped = Math.max(0.02, Math.min(1, progress));
  const arc = ctx.createLinearGradient(cx - r, cy + r, cx + r, cy - r);
  arc.addColorStop(0, palette.accent);
  arc.addColorStop(1, palette.accentAlt);
  ctx.beginPath();
  ctx.arc(cx, cy, r, start, start + Math.PI * 2 * clamped);
  ctx.lineWidth = thickness;
  ctx.strokeStyle = arc;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.lineCap = 'butt';

  ctx.fillStyle = palette.text;
  ctx.font = `700 ${px(64)}px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.fillText(value, cx, cy + px(14));
  ctx.fillStyle = palette.subtext;
  ctx.font = `600 ${px(16)}px ${FONT_MONO}`;
  drawTracked(ctx, label, cx, cy + px(44), px(3), 'center');
  ctx.textAlign = 'left';
}

interface LegendItem {
  label: string;
  value: number;
  color: string;
}

function legendChipWidth(
  ctx: CanvasRenderingContext2D,
  label: string,
  value: string,
  px: Px
): number {
  ctx.font = `600 ${px(17)}px ${FONT_MONO}`;
  const tracking = px(2);
  const textW = trackedWidth(ctx, label, tracking);
  const valueW = ctx.measureText(value).width;
  return px(34) + textW + px(10) + valueW + px(16);
}

/** Legend chip: colour dot + group name + set count. */
function drawLegendChip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  value: string,
  color: string,
  palette: SharePalette,
  px: Px
): number {
  const h = px(34);
  const width = legendChipWidth(ctx, label, value, px);
  roundRect(ctx, x, y, width, h, h / 2);
  ctx.fillStyle = palette.panel;
  ctx.fill();
  ctx.strokeStyle = palette.panelBorder;
  ctx.lineWidth = px(2);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x + px(18), y + h / 2, px(6), 0, Math.PI * 2);
  ctx.fill();

  const baseline = y + h / 2 + px(6);
  ctx.fillStyle = palette.text;
  ctx.font = `600 ${px(17)}px ${FONT_MONO}`;
  drawTracked(ctx, label, x + px(34), baseline, px(2));

  ctx.fillStyle = palette.subtext;
  ctx.fillText(
    value,
    x + px(34) + trackedWidth(ctx, label, px(2)) + px(10),
    baseline
  );
  return width;
}

/** Rounded "data field" card, Garmin Connect style. */
function drawDataCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tile: StatTile,
  ratio: number,
  palette: SharePalette,
  px: Px
) {
  roundRect(ctx, x, y, w, h, px(22));
  ctx.fillStyle = palette.panel;
  ctx.fill();
  ctx.strokeStyle = palette.panelBorder;
  ctx.lineWidth = px(2);
  ctx.stroke();

  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(x + px(26), y + px(30), px(5), 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.subtext;
  ctx.font = `600 ${px(17)}px ${FONT_MONO}`;
  drawTracked(ctx, tile.label.toUpperCase(), x + px(40), y + px(37), px(2));

  const { num, unit } = splitValue(tile.value);
  const maxW = w - px(44);
  const sizeCap = Math.min(58, h / 2.6);
  let size = sizeCap;
  const measure = () => {
    ctx.font = `700 ${px(size)}px ${FONT_DISPLAY}`;
    const numW = ctx.measureText(num).width;
    ctx.font = `600 ${px(Math.max(15, size * 0.44))}px ${FONT_MONO}`;
    const unitW = unit ? ctx.measureText(unit).width + px(6) : 0;
    return { numW, unitW };
  };
  let measured = measure();
  while (size > 24 && measured.numW + measured.unitW > maxW) {
    size -= 2;
    measured = measure();
  }

  const baseline = y + h - px(30);
  ctx.fillStyle = palette.text;
  ctx.font = `700 ${px(size)}px ${FONT_DISPLAY}`;
  ctx.fillText(num, x + px(24), baseline);
  if (unit) {
    ctx.fillStyle = palette.subtext;
    ctx.font = `600 ${px(Math.max(15, size * 0.44))}px ${FONT_MONO}`;
    ctx.fillText(unit, x + px(24) + measured.numW + px(6), baseline);
  }

  const railY = y + h - px(16);
  const railW = w - px(48);
  ctx.fillStyle = palette.line;
  roundRect(ctx, x + px(24), railY, railW, px(5), px(3));
  ctx.fill();
  ctx.fillStyle = palette.accent;
  roundRect(
    ctx,
    x + px(24),
    railY,
    Math.max(px(12), railW * Math.max(0.06, Math.min(1, ratio))),
    px(5),
    px(3)
  );
  ctx.fill();
}

/** Row of data field cards, each with a decorative progress rail. */
function drawStatCards(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tiles: StatTile[],
  palette: SharePalette,
  px: Px
) {
  const gap = px(16);
  const cardW = (w - gap * (tiles.length - 1)) / tiles.length;
  const numbers = tiles.map(
    (tile) => Number(tile.value.replace(/[^\d.]/g, '')) || 0
  );
  const max = Math.max(...numbers, 1);

  tiles.forEach((tile, index) => {
    drawDataCard(
      ctx,
      x + index * (cardW + gap),
      y,
      cardW,
      h,
      tile,
      numbers[index] / max,
      palette,
      px
    );
  });
}

/** Proportional muscle-split bar + legend. Returns the next y position. */
function drawSplitSection(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  groups: { group: string; sets: number }[],
  totalSets: number,
  palette: SharePalette,
  px: Px
): number {
  ctx.fillStyle = palette.accent;
  ctx.font = `600 ${px(19)}px ${FONT_MONO}`;
  drawTracked(ctx, 'MUSCLE SPLIT', x, y + px(20), px(4));

  ctx.fillStyle = palette.subtext;
  drawTracked(ctx, `${totalSets} SETS`, x + w, y + px(20), px(3), 'right');

  const barY = y + px(38);
  const barH = px(18);
  ctx.fillStyle = palette.line;
  roundRect(ctx, x, barY, w, barH, barH / 2);
  ctx.fill();

  const gap = px(5);
  const usable = w - gap * (groups.length - 1);
  const total = groups.reduce((sum, entry) => sum + entry.sets, 0) || 1;
  let cursor = x;
  groups.forEach((entry, index) => {
    const segW = Math.max(barH, (usable * entry.sets) / total);
    ctx.fillStyle = groupColor(index);
    roundRect(ctx, cursor, barY, segW, barH, barH / 2);
    ctx.fill();
    cursor += segW + gap;
  });

  const legendY = barY + barH + px(22);
  const maxX = x + w;
  let lx = x;
  groups.forEach((entry, index) => {
    const label = entry.group.toUpperCase();
    const value = `${entry.sets}`;
    const chipW = legendChipWidth(ctx, label, value, px);
    if (lx + chipW > maxX) return;
    drawLegendChip(
      ctx,
      lx,
      legendY,
      label,
      value,
      groupColor(index),
      palette,
      px
    );
    lx += chipW + px(10);
  });

  return legendY + px(34) + px(28);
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

/** True when the day only holds cardio work (no lifting volume). */
function isCardioDay(totals: ShareTotals): boolean {
  return (
    totals.volume === 0 && (totals.distanceKm > 0 || totals.durationMinutes > 0)
  );
}

/** Headline metric drawn huge in the hero block. */
function heroMetric(summary: ShareSummary): StatTile {
  const totals = summary.totals;
  if (isCardioDay(totals)) {
    return totals.distanceKm > 0
      ? { label: 'Distance covered', value: formatDistance(totals.distanceKm) }
      : {
          label: 'Time in motion',
          value: formatDuration(totals.durationMinutes),
        };
  }
  if (totals.reps > 0) {
    return { label: '', value: `${totals.reps} reps` };
  }
  if (totals.sets > 0) {
    return { label: '', value: `${totals.sets} sets` };
  }
  return { label: 'Session', value: '0' };
}

interface BodyPanelOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  px: Px;
  palette: SharePalette;
  bodySvgs: SVGSVGElement[];
  legend: LegendItem[];
}

/** Shared panel chrome: fill, border, dot grid, hatch and HUD brackets. */
function drawPanelChrome(
  ctx: CanvasRenderingContext2D,
  { x, y, w, h, px, palette }: Omit<BodyPanelOptions, 'bodySvgs' | 'legend'>
) {
  const radius = px(26);
  ctx.fillStyle = palette.panel;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = palette.panelBorder;
  ctx.lineWidth = px(2);
  ctx.stroke();

  ctx.save();
  roundRect(ctx, x, y, w, h, radius);
  ctx.clip();
  ctx.fillStyle = palette.gridDot;
  const gap = px(40);
  for (let dx = x + gap / 2; dx < x + w; dx += gap) {
    for (let dy = y + gap / 2; dy < y + h; dy += gap) {
      ctx.fillRect(dx, dy, px(3), px(3));
    }
  }
  ctx.globalAlpha = 0.05;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = px(3);
  for (let i = -2; i < 6; i += 1) {
    const off = i * px(64);
    ctx.beginPath();
    ctx.moveTo(x + off, y + h);
    ctx.lineTo(x + off + w * 0.5, y);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = px(5);
  drawCorners(ctx, x + px(14), y + px(14), w - px(28), h - px(28), px(44));
}

/** Body-map HUD panel with rasterised figures and a muscle legend. */
async function drawBodyPanel(
  ctx: CanvasRenderingContext2D,
  { x, y, w, h, px, palette, bodySvgs, legend }: BodyPanelOptions
) {
  drawPanelChrome(ctx, { x, y, w, h, px, palette });

  const hasHeader = h >= px(320);
  if (hasHeader) {
    ctx.fillStyle = palette.accent;
    ctx.font = `600 ${px(19)}px ${FONT_MONO}`;
    drawTracked(ctx, 'MUSCLE MAP', x + px(42), y + px(54), px(4));
    ctx.fillStyle = palette.subtext;
    ctx.font = `500 ${px(18)}px ${FONT_MONO}`;
    drawTracked(
      ctx,
      `${bodySvgs.length} VIEW${bodySvgs.length > 1 ? 'S' : ''}`,
      x + w - px(42),
      y + px(54),
      px(3),
      'right'
    );
  }

  const svgs = bodySvgs.slice(0, 2);
  const labelH = px(38);
  const topPad = hasHeader ? px(86) : px(34);
  const figureGap = px(56);
  const available = h - topPad - labelH - px(28);
  // Cap the raster height so tall artboards don't produce a blurred giant.
  const figureH = Math.max(px(110), Math.min(available, px(640)));
  const figureW = figureH / 2; // react-body-highlighter uses a 100×200 viewBox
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
    ctx.fillStyle = palette.subtext;
    ctx.font = `600 ${px(20)}px ${FONT_MONO}`;
    drawTracked(
      ctx,
      VIEW_LABELS[index] ?? '',
      fx + figureW / 2,
      figureTop + figureH + px(28),
      px(4),
      'center'
    );
  });

  if (legend.length && h >= px(430)) {
    const ly = y + h - px(58);
    const maxX = x + w - px(42);
    let lx = x + px(42);
    legend.forEach((item) => {
      const chipW = legendChipWidth(ctx, item.label, `${item.value}`, px);
      if (lx + chipW > maxX) return;
      drawLegendChip(
        ctx,
        lx,
        ly,
        item.label,
        `${item.value}`,
        item.color,
        palette,
        px
      );
      lx += chipW + px(10);
    });
  }
}

/** Empty-state panel shown on rest days. */
function drawRestPanel(
  ctx: CanvasRenderingContext2D,
  { x, y, w, h, px, palette }: Omit<BodyPanelOptions, 'bodySvgs' | 'legend'>
) {
  drawPanelChrome(ctx, { x, y, w, h, px, palette });

  const centerY = y + h / 2;
  const cx = x + w / 2;
  ctx.fillStyle = palette.accent;
  ctx.font = `600 ${px(20)}px ${FONT_MONO}`;
  drawTracked(ctx, 'RECOVERY DAY', cx, centerY - px(20), px(6), 'center');

  ctx.textAlign = 'center';
  ctx.fillStyle = palette.text;
  ctx.font = `700 ${px(44)}px ${FONT_DISPLAY}`;
  ctx.fillText('Rest & recover', cx, centerY + px(42));
  ctx.fillStyle = palette.subtext;
  ctx.font = `500 ${px(24)}px ${FONT_SANS}`;
  ctx.fillText('No session logged for this day yet.', cx, centerY + px(84));
  ctx.textAlign = 'left';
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
  const padding = px(64);
  const contentW = W - padding * 2;
  // 4:5 and 1:1 artboards are vertically tight — densify the layout there.
  const tight = H < 1500;
  const scale = (value: number) => px(tight ? value * 0.82 : value);

  await ensureFonts();

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported in this browser.');

  ctx.textAlign = 'left';

  drawBackground(ctx, W, H, palette, px);
  drawFrame(ctx, W, H, palette, px);

  // ── Footer anchored to the bottom; the middle adapts around it
  const footerLines = summary.note
    ? wrapLines(ctx, `“${summary.note}”`, contentW).slice(0, 2)
    : [];
  const footerLinesH = footerLines.length
    ? footerLines.length * px(40) + px(16)
    : 0;
  const footerH = footerLinesH + px(2) + px(52);
  const footerTop = H - padding - footerH;
  const bottomEdge = footerTop;

  // ── Header: brand badge + date
  let y = padding + px(2);
  const badge = px(52);
  drawLogoBadge(ctx, padding, y, badge, palette, px);
  ctx.fillStyle = palette.text;
  ctx.font = `700 ${px(28)}px ${FONT_DISPLAY}`;
  drawTracked(
    ctx,
    'MY GYM PAL',
    padding + badge + px(18),
    y + badge * 0.68,
    px(2)
  );

  ctx.fillStyle = palette.subtext;
  ctx.font = `500 ${px(22)}px ${FONT_MONO}`;
  drawTracked(
    ctx,
    summary.shortDate.toUpperCase(),
    W - padding,
    y + badge * 0.68,
    px(2),
    'right'
  );

  y += badge + px(20);

  // Accent rule, fading into the background.
  const rule = ctx.createLinearGradient(padding, 0, padding + contentW, 0);
  rule.addColorStop(0, palette.accent);
  rule.addColorStop(0.45, palette.accentAlt);
  rule.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rule;
  ctx.fillRect(padding, y, contentW, px(4));
  y += px(4) + px(32);

  // ── Status chips
  const chipH = px(46);
  let chipX = padding;
  chipX +=
    drawChip(
      ctx,
      chipX,
      y,
      chipH,
      summary.hasWorkout ? 'Strength session' : 'Recovery day',
      { px, palette, dot: palette.accent }
    ) + px(10);
  if (streak && streak > 0) {
    chipX +=
      drawChip(ctx, chipX, y, chipH, `${streak} day streak`, {
        px,
        palette,
        dot: palette.accentAlt,
      }) + px(10);
  }
  if (summary.totals.exercises > 1) {
    drawChip(ctx, chipX, y, chipH, `${summary.totals.exercises} moves`, {
      px,
      palette,
    });
  }
  y += chipH + px(36);

  // ── Headline
  const headline = summary.hasWorkout ? summary.focusLabel : 'Rest day';
  const headlineSize = tight ? 76 : 96;
  ctx.fillStyle = palette.text;
  ctx.font = `700 ${px(headlineSize)}px ${FONT_DISPLAY}`;
  wrapLines(ctx, headline.toUpperCase(), contentW)
    .slice(0, 2)
    .forEach((line) => {
      y += px(Math.round(headlineSize * 1.04));
      ctx.fillText(line, padding, y);
    });
  y += px(8);

  // ── Hero metric + streak gauge
  const hero = heroMetric(summary);
  const ringR = scale(84);
  const ringThickness = scale(15);
  const ringX = W - padding - ringR;
  const heroH = scale(226);
  const heroTop = y;
  const ringCy = heroTop + heroH / 2;
  const { num, unit } = splitValue(hero.value);
  const heroMaxW = ringX - ringR - padding - px(48);
  let heroSize = tight ? 128 : 168;
  const measureHero = () => {
    ctx.font = `700 ${px(heroSize)}px ${FONT_DISPLAY}`;
    const numW = ctx.measureText(num).width;
    ctx.font = `600 ${px(Math.max(20, heroSize * 0.34))}px ${FONT_MONO}`;
    const unitW = unit ? ctx.measureText(unit).width + px(12) : 0;
    return { numW, unitW };
  };
  let heroMeasure = measureHero();
  while (heroSize > 46 && heroMeasure.numW + heroMeasure.unitW > heroMaxW) {
    heroSize -= 4;
    heroMeasure = measureHero();
  }

  ctx.fillStyle = palette.accent;
  ctx.font = `600 ${px(19)}px ${FONT_MONO}`;
  drawTracked(ctx, hero.label.toUpperCase(), padding, heroTop + px(26), px(5));

  const heroBaseline = heroTop + heroH * 0.6;
  ctx.fillStyle = palette.text;
  ctx.font = `700 ${px(heroSize)}px ${FONT_DISPLAY}`;
  ctx.fillText(num, padding, heroBaseline);
  if (unit) {
    ctx.fillStyle = palette.subtext;
    ctx.font = `600 ${px(Math.max(20, heroSize * 0.34))}px ${FONT_MONO}`;
    ctx.fillText(unit, padding + heroMeasure.numW + px(12), heroBaseline);
  }

  const heroBits: string[] = [];
  if (summary.totals.sets > 0) {
    heroBits.push(`${summary.totals.sets} sets`);
  }
  if (summary.totals.topWeight > 0) {
    heroBits.push(`top ${summary.totals.topWeight}kg`);
  }
  // Skip the duration when it is already drawn as the hero value.
  const durationIsHero =
    isCardioDay(summary.totals) && summary.totals.distanceKm === 0;
  if (summary.totals.durationMinutes > 0 && !durationIsHero) {
    heroBits.push(formatDuration(summary.totals.durationMinutes));
  }
  if (!heroBits.length && summary.totals.exercises > 0) {
    heroBits.push(
      `${summary.totals.exercises} ${
        summary.totals.exercises === 1 ? 'exercise' : 'exercises'
      }`
    );
  }
  ctx.fillStyle = palette.subtext;
  ctx.font = `500 ${px(23)}px ${FONT_MONO}`;
  ctx.fillText(
    fitText(ctx, heroBits.join('   ·   ') || 'No sets logged yet', heroMaxW),
    padding,
    heroTop + heroH - px(8)
  );

  drawRing(
    ctx,
    ringX,
    ringCy,
    ringR,
    ringThickness,
    streak && streak > 0 ? Math.min(1, streak / 30) : 0,
    palette,
    px,
    streak && streak > 0 ? `${streak}` : '0',
    'DAY STREAK'
  );

  y = heroTop + heroH + px(24);

  // ── Adaptive optional blocks — dropped when the artboard is too short
  const tiles = buildStatTiles(summary, streak);
  const cardH = scale(116);
  const splitH = px(158);
  const minPanel = tight ? px(180) : px(260);
  // Optional blocks only render when they still leave the map enough room.
  const mapTarget = tight ? px(340) : px(430);
  let room = bottomEdge - px(32) - y;

  const showCards = tiles.length > 0 && room - cardH >= mapTarget;
  if (showCards) room -= cardH + px(26);

  const groups = summary.groups
    .filter((entry) => entry.group !== 'Other')
    .slice(0, 4);
  const showSplit = groups.length > 1 && room - splitH >= mapTarget;

  if (showCards) {
    drawStatCards(
      ctx,
      padding,
      y,
      contentW,
      cardH,
      tiles.slice(0, 4),
      palette,
      px
    );
    y += cardH + px(26);
  }

  if (showSplit) {
    y =
      drawSplitSection(
        ctx,
        padding,
        y,
        contentW,
        groups,
        summary.totals.sets,
        palette,
        px
      ) + px(18);
  }

  // ── Body map panel fills the remaining middle space
  const panelTop = y + px(6);
  const panelBottom = bottomEdge - px(30);
  const panelH = Math.max(minPanel, panelBottom - panelTop);

  const legend: LegendItem[] = summary.groups
    .slice(0, 4)
    .map((entry, index) => ({
      label: entry.group.toUpperCase(),
      value: entry.sets,
      color: groupColor(index),
    }));

  if (summary.hasWorkout) {
    await drawBodyPanel(ctx, {
      x: padding,
      y: panelTop,
      w: contentW,
      h: panelH,
      px,
      palette,
      bodySvgs,
      // The split bar already shows the legend, so skip the duplicate.
      legend: showSplit ? [] : legend,
    });
  } else {
    drawRestPanel(ctx, {
      x: padding,
      y: panelTop,
      w: contentW,
      h: panelH,
      px,
      palette,
    });
  }

  // ── Footer: optional note, then brand line
  let footerY = footerTop;
  footerLines.forEach((line) => {
    footerY += px(40);
    ctx.fillStyle = palette.subtext;
    ctx.font = `italic 500 ${px(27)}px ${FONT_SANS}`;
    ctx.fillText(line, padding, footerY);
  });

  const brandTop = footerTop + footerLinesH + px(2);
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = px(2);
  hLine(ctx, padding, W - padding, brandTop);

  const brandBadge = px(40);
  drawLogoBadge(ctx, padding, brandTop + px(10), brandBadge, palette, px);

  const brandBase = brandTop + px(10) + brandBadge * 0.68;
  ctx.fillStyle = palette.text;
  ctx.font = `700 ${px(24)}px ${FONT_DISPLAY}`;
  drawTracked(
    ctx,
    'MY GYM PAL',
    padding + brandBadge + px(14),
    brandBase,
    px(2)
  );

  ctx.fillStyle = palette.subtext;
  ctx.font = `500 ${px(21)}px ${FONT_MONO}`;
  drawTracked(
    ctx,
    summary.dayLabel.toUpperCase(),
    W - padding,
    brandBase,
    px(2),
    'right'
  );

  return {
    canvas,
    blob: await canvasToBlob(canvas),
    filename: fileName,
    caption: buildShareCaption(summary, streak),
  };
}

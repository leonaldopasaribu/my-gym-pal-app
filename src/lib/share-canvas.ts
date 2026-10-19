import {
  SHARE_FORMATS,
  buildShareCaption,
  buildStatTiles,
  type ShareFormatId,
  type ShareSummary,
} from './share-card';

// ─── Themes ──────────────────────────────────────────────────────────────────

export type ShareThemeId = 'dark' | 'light';

export interface SharePalette {
  bg: string;
  glow: string;
  text: string;
  subtext: string;
  line: string;
  panel: string;
  accent: string;
  bodyColor: string;
  highlightColors: string[];
}

export const SHARE_THEMES: Record<ShareThemeId, SharePalette> = {
  dark: {
    bg: '#0a0a0b',
    glow: 'rgba(249, 115, 22, 0.20)',
    text: '#fafafa',
    subtext: '#8b8b91',
    line: 'rgba(255, 255, 255, 0.10)',
    panel: 'rgba(255, 255, 255, 0.035)',
    accent: '#f97316',
    bodyColor: '#2c2c31',
    highlightColors: ['#fdba74', '#fb923c', '#f97316'],
  },
  light: {
    bg: '#ffffff',
    glow: 'rgba(249, 115, 22, 0.10)',
    text: '#0f0f10',
    subtext: '#6f6f75',
    line: 'rgba(0, 0, 0, 0.09)',
    panel: 'rgba(0, 0, 0, 0.025)',
    accent: '#ea580c',
    bodyColor: '#d4d4d8',
    highlightColors: ['#fdba74', '#fb923c', '#f97316'],
  },
};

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
      fonts.load(`700 64px ${FONT_DISPLAY}`),
      fonts.load(`600 32px ${FONT_MONO}`),
      fonts.load(`600 32px ${FONT_SANS}`),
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
  const padding = px(72);
  const contentW = W - padding * 2;

  await ensureFonts();

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported in this browser.');

  ctx.textAlign = 'left';

  // Background + accent glow.
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(
    W * 0.82,
    H * 0.05,
    0,
    W * 0.82,
    H * 0.05,
    W * 0.7
  );
  glow.addColorStop(0, palette.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // ── Header: brand mark + date
  let y = padding + px(6);
  const headerBase = y + px(22);

  ctx.fillStyle = palette.accent;
  ctx.fillRect(padding, headerBase - px(16), px(16), px(16));
  ctx.font = `600 ${px(24)}px ${FONT_MONO}`;
  drawTracked(ctx, 'MY GYM PAL', padding + px(30), headerBase, px(6));

  ctx.fillStyle = palette.subtext;
  ctx.font = `500 ${px(26)}px ${FONT_MONO}`;
  drawTracked(
    ctx,
    summary.shortDate.toUpperCase(),
    W - padding,
    headerBase,
    px(2),
    'right'
  );

  // ── Zone bar (5 segments, rising intensity)
  const barTop = y + px(52);
  const barGap = px(6);
  const segW = (contentW - barGap * 4) / 5;
  const segAlpha = [0.25, 0.4, 0.6, 0.8, 1];
  segAlpha.forEach((alpha, i) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = palette.accent;
    ctx.fillRect(padding + i * (segW + barGap), barTop, segW, px(6));
  });
  ctx.globalAlpha = 1;

  // ── Activity label + headline
  y = barTop + px(6) + px(54);
  ctx.fillStyle = palette.accent;
  ctx.font = `600 ${px(22)}px ${FONT_MONO}`;
  drawTracked(
    ctx,
    summary.hasWorkout ? 'STRENGTH TRAINING' : 'RECOVERY',
    padding,
    y,
    px(5)
  );

  const headline = summary.hasWorkout ? summary.focusLabel : 'Rest day';
  ctx.fillStyle = palette.text;
  ctx.font = `700 ${px(84)}px ${FONT_DISPLAY}`;
  y += px(6);
  wrapLines(ctx, headline, contentW)
    .slice(0, 2)
    .forEach((line) => {
      y += px(88);
      ctx.fillText(line, padding, y);
    });

  if (!summary.hasWorkout) {
    ctx.fillStyle = palette.subtext;
    ctx.font = `500 ${px(28)}px ${FONT_SANS}`;
    y += px(46);
    ctx.fillText('Recovery day — nothing logged yet.', padding, y);
  }

  // ── Data fields (Garmin-style grid, hairline separators)
  const tiles = buildStatTiles(summary, streak);
  if (tiles.length) {
    const cols = Math.min(tiles.length, 3);
    const rowsN = Math.ceil(tiles.length / cols);
    const cellW = contentW / cols;
    const cellH = px(150);
    const gridTop = y + px(44);

    ctx.strokeStyle = palette.line;
    ctx.lineWidth = px(2);
    hLine(ctx, padding, W - padding, gridTop);

    tiles.forEach((tile, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const x = padding + col * cellW;
      const cy = gridTop + row * cellH;
      const inset = col === 0 ? 0 : px(28);
      const maxW = cellW - inset - px(16);

      if (col > 0) {
        ctx.strokeStyle = palette.line;
        vLine(ctx, x, cy + px(24), cy + cellH - px(24));
      }

      ctx.fillStyle = palette.subtext;
      ctx.font = `600 ${px(19)}px ${FONT_MONO}`;
      drawTracked(ctx, tile.label.toUpperCase(), x + inset, cy + px(46), px(3));

      // Big number + small unit; shrink until it fits the cell.
      const { num, unit } = splitValue(tile.value);
      let size = 64;
      let numW = 0;
      let unitW = 0;
      const measure = () => {
        ctx.font = `700 ${px(size)}px ${FONT_DISPLAY}`;
        numW = ctx.measureText(num).width;
        ctx.font = `600 ${px(Math.max(18, size * 0.4))}px ${FONT_MONO}`;
        unitW = unit ? ctx.measureText(unit).width + px(8) : 0;
      };
      measure();
      while (size > 32 && numW + unitW > maxW) {
        size -= 4;
        measure();
      }

      ctx.fillStyle = palette.text;
      ctx.font = `700 ${px(size)}px ${FONT_DISPLAY}`;
      ctx.fillText(fitText(ctx, num, maxW), x + inset, cy + px(116));

      if (unit && numW + unitW <= maxW) {
        ctx.fillStyle = palette.subtext;
        ctx.font = `600 ${px(Math.max(18, size * 0.4))}px ${FONT_MONO}`;
        ctx.fillText(unit, x + inset + numW + px(8), cy + px(116));
      }

      // Row bottom hairline (once per row, at the last cell).
      if (col === cols - 1 || index === tiles.length - 1) {
        ctx.strokeStyle = palette.line;
        hLine(ctx, padding, W - padding, cy + cellH);
      }
    });

    y = gridTop + rowsN * cellH;
  }

  // ── Bottom-anchored blocks: footer (note) and exercise list
  const footerLines = summary.note
    ? wrapLines(ctx, `“${summary.note}”`, contentW).slice(0, 2)
    : [];
  const footerH =
    (footerLines.length ? footerLines.length * px(40) + px(26) : 0) +
    px(2) +
    px(44);
  const footerTop = H - padding - footerH;

  const rows = summary.exercises.slice(0, format.maxExercises);
  const rowH = px(80);
  const listH = rows.length ? rows.length * rowH : 0;
  const listTop = footerTop - (listH ? listH + px(40) : 0);

  // ── Body map panel (HUD style) fills the remaining middle space
  const panelTop = y + px(40);
  const panelBottom = (listH ? listTop : footerTop) - px(36);
  const panelH = Math.max(px(260), panelBottom - panelTop);
  const panelX = padding;
  const panelW = contentW;

  ctx.fillStyle = palette.panel;
  roundRect(ctx, panelX, panelTop, panelW, panelH, px(12));
  ctx.fill();

  // Dot grid, clipped to the panel.
  ctx.save();
  roundRect(ctx, panelX, panelTop, panelW, panelH, px(12));
  ctx.clip();
  ctx.fillStyle = palette.line;
  const dotGap = px(36);
  for (let dx = panelX + dotGap / 2; dx < panelX + panelW; dx += dotGap) {
    for (let dy = panelTop + dotGap / 2; dy < panelTop + panelH; dy += dotGap) {
      ctx.fillRect(dx, dy, px(3), px(3));
    }
  }
  ctx.restore();

  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = px(4);
  drawCorners(ctx, panelX, panelTop, panelW, panelH, px(36));

  const svgs = bodySvgs.slice(0, 2);
  const figureInset = px(56);
  const labelH = px(46);
  const figureGap = px(48);
  const figureH = Math.max(px(120), panelH - figureInset * 2 - labelH);
  const figureW = figureH / 2; // react-body-highlighter uses a 100×200 viewBox
  const totalFiguresW = figureW * svgs.length + figureGap * (svgs.length - 1);
  const figureStartX = panelX + (panelW - totalFiguresW) / 2;
  const figureTop = panelTop + (panelH - figureH) / 2 - labelH / 2;

  const images = await Promise.all(
    svgs.map((svg) =>
      svgToImage(
        serializeBodySvg(svg, Math.round(figureW), Math.round(figureH))
      )
    )
  );

  images.forEach((image, index) => {
    const x = figureStartX + index * (figureW + figureGap);
    ctx.drawImage(image, x, figureTop, figureW, figureH);

    ctx.fillStyle = palette.subtext;
    ctx.font = `600 ${px(22)}px ${FONT_MONO}`;
    drawTracked(
      ctx,
      VIEW_LABELS[index] ?? '',
      x + figureW / 2,
      panelTop + panelH - figureInset / 2,
      px(4),
      'center'
    );
  });

  // ── Exercise list (numbered rows)
  if (rows.length) {
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = px(2);
    hLine(ctx, padding, W - padding, listTop - px(20));

    const indexW = px(64);

    rows.forEach((row, index) => {
      const rowY = listTop + index * rowH + px(42);

      ctx.fillStyle = palette.accent;
      ctx.font = `600 ${px(22)}px ${FONT_MONO}`;
      ctx.fillText(String(index + 1).padStart(2, '0'), padding, rowY);

      ctx.fillStyle = palette.text;
      ctx.font = `600 ${px(30)}px ${FONT_SANS}`;
      ctx.fillText(
        fitText(ctx, row.name, contentW - indexW - px(280)),
        padding + indexW,
        rowY
      );

      ctx.fillStyle = palette.subtext;
      ctx.font = `500 ${px(26)}px ${FONT_MONO}`;
      ctx.textAlign = 'right';
      ctx.fillText(fitText(ctx, row.detail, px(260)), W - padding, rowY);
      ctx.textAlign = 'left';

      if (index < rows.length - 1) {
        ctx.strokeStyle = palette.line;
        hLine(ctx, padding, W - padding, listTop + (index + 1) * rowH);
      }
    });
  }

  // ── Footer: optional note, then brand line
  let footerY = footerTop;
  footerLines.forEach((line) => {
    footerY += px(40);
    ctx.fillStyle = palette.subtext;
    ctx.font = `italic 500 ${px(28)}px ${FONT_SANS}`;
    ctx.fillText(line, padding, footerY);
  });

  if (footerLines.length) footerY += px(26);
  footerY += px(2);

  ctx.strokeStyle = palette.line;
  ctx.lineWidth = px(2);
  hLine(ctx, padding, W - padding, footerY);

  ctx.fillStyle = palette.accent;
  ctx.fillRect(padding, footerY + px(20), px(12), px(12));

  ctx.fillStyle = palette.subtext;
  ctx.font = `600 ${px(22)}px ${FONT_MONO}`;
  drawTracked(ctx, 'MY GYM PAL', padding + px(24), footerY + px(34), px(5));

  drawTracked(
    ctx,
    summary.dayLabel.toUpperCase(),
    W - padding,
    footerY + px(34),
    px(3),
    'right'
  );

  return {
    canvas,
    blob: await canvasToBlob(canvas),
    filename: fileName,
    caption: buildShareCaption(summary, streak),
  };
}

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import Model from 'react-body-highlighter';
import { useTheme } from 'next-themes';
import {
  Check,
  Copy,
  Download,
  Loader2,
  Moon,
  Share2,
  Sun,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { Exercise, WorkoutEntry } from '@/lib/gym-types';
import {
  SHARE_FORMAT_IDS,
  SHARE_FORMATS,
  buildShareCaption,
  buildShareSummary,
  shareFileName,
  type ShareFormatId,
} from '@/lib/share-card';
import {
  bodyMapColors,
  copyToClipboard,
  downloadBlob,
  renderShareCard,
  shareOrDownloadImage,
  type RenderedShareCard,
  type ShareThemeId,
} from '@/lib/share-canvas';

/** Body maps rendered here are never shown — they only feed the exported PNG. */
const OFFSCREEN_STYLE: CSSProperties = {
  position: 'fixed',
  top: -10000,
  left: -10000,
  width: 200,
  height: 400,
};

export interface ShareProgressDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: string;
  workouts: WorkoutEntry[];
  exercises: Exercise[];
  streak?: number;
}

export function ShareProgressDialog({
  open,
  onOpenChange,
  date,
  workouts,
  exercises,
  streak,
}: ShareProgressDialogProps) {
  const { resolvedTheme } = useTheme();
  const [formatId, setFormatId] = useState<ShareFormatId>('story');
  const [themeOverride, setThemeOverride] = useState<ShareThemeId | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rendered, setRendered] = useState<RenderedShareCard | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [captionCopied, setCaptionCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const renderTokenRef = useRef(0);

  const themeId: ShareThemeId =
    themeOverride ?? (resolvedTheme === 'light' ? 'light' : 'dark');

  const summary = useMemo(
    () => buildShareSummary({ date, workouts, exercises }),
    [date, workouts, exercises]
  );
  const caption = useMemo(
    () => buildShareCaption(summary, streak),
    [summary, streak]
  );
  const format = SHARE_FORMATS[formatId];
  const modelColors = bodyMapColors(themeId);

  // Re-render the card whenever the day, format, or theme changes.
  useEffect(() => {
    if (!open) return;

    const svgElements = [frontRef.current, backRef.current]
      .map((el) => el?.querySelector('svg'))
      .filter((svg): svg is SVGSVGElement => Boolean(svg));
    if (svgElements.length < 2) return;

    const token = ++renderTokenRef.current;
    setIsRendering(true);
    setError(null);

    renderShareCard({
      summary,
      formatId,
      themeId,
      streak,
      bodySvgs: svgElements,
      fileName: shareFileName(date, formatId),
    })
      .then((result) => {
        if (renderTokenRef.current !== token) return;
        setRendered(result);
        setPreviewUrl(result.canvas.toDataURL('image/png'));
      })
      .catch((err) => {
        if (renderTokenRef.current !== token) return;
        console.error(err);
        setError(
          err instanceof Error ? err.message : 'Failed to build the image.'
        );
      })
      .finally(() => {
        if (renderTokenRef.current === token) setIsRendering(false);
      });
  }, [open, summary, formatId, themeId, streak, date]);

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setCaptionCopied(false);
      setIsSharing(false);
    }
    onOpenChange(next);
  };

  const handleShare = async () => {
    if (!rendered) return;
    setIsSharing(true);
    try {
      const outcome = await shareOrDownloadImage(
        rendered.blob,
        rendered.filename,
        caption
      );
      if (outcome === 'shared') {
        toast.success('Shared! Pick your app to post your progress.');
      } else if (outcome === 'downloaded') {
        toast.success('Image saved to your device.');
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not share the image.'
      );
    } finally {
      setIsSharing(false);
    }
  };

  const handleDownload = () => {
    if (!rendered) return;
    downloadBlob(rendered.blob, rendered.filename);
    toast.success('Image saved.');
  };

  const handleCopyCaption = async () => {
    const ok = await copyToClipboard(caption);
    if (!ok) {
      toast.error('Could not copy the caption.');
      return;
    }
    setCaptionCopied(true);
    toast.success('Caption copied.');
    window.setTimeout(() => setCaptionCopied(false), 2000);
  };

  return (
    <>
      {/* Offscreen body maps — serialized straight into the exported PNG */}
      <div aria-hidden className="pointer-events-none absolute">
        <div ref={frontRef} style={OFFSCREEN_STYLE}>
          <Model
            type="anterior"
            style={{ width: '100%', height: '100%' }}
            bodyColor={modelColors.bodyColor}
            highlightedColors={modelColors.highlightedColors}
            data={summary.modelData}
          />
        </div>
        <div ref={backRef} style={OFFSCREEN_STYLE}>
          <Model
            type="posterior"
            style={{ width: '100%', height: '100%' }}
            bodyColor={modelColors.bodyColor}
            highlightedColors={modelColors.highlightedColors}
            data={summary.modelData}
          />
        </div>
      </div>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="surface border-border/60 shadow-card flex max-h-[88dvh] w-[calc(100%-2rem)] flex-col gap-4 overflow-hidden rounded-2xl p-4 sm:w-full sm:max-w-lg sm:p-6">
          <DialogHeader className="pr-8 text-left">
            <DialogTitle className="font-display text-lg font-bold tracking-tight sm:text-xl">
              Share progress
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs sm:text-sm">
              {summary.dayLabel}
            </DialogDescription>
          </DialogHeader>

          {/* Scrollable middle — keeps header and actions accessible on short viewports */}
          <div className="-mx-1 min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-1">
            {/* Minimal pill controls matching app tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Card format"
                className="bg-muted/70 border-border/50 inline-flex items-center rounded-full border p-1"
              >
                {SHARE_FORMAT_IDS.map((id) => {
                  const active = formatId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFormatId(id)}
                      aria-pressed={active}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors',
                        active
                          ? 'bg-foreground text-background'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <span>{SHARE_FORMATS[id].label}</span>
                      <span
                        className={cn(
                          'font-mono text-[10px]',
                          active
                            ? 'text-background/70'
                            : 'text-muted-foreground/75'
                        )}
                      >
                        {SHARE_FORMATS[id].hint}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                role="group"
                aria-label="Card theme"
                className="bg-muted/70 border-border/50 inline-flex items-center rounded-full border p-1"
              >
                {(
                  [
                    { id: 'dark', label: 'Dark', icon: Moon },
                    { id: 'light', label: 'Light', icon: Sun },
                  ] as const
                ).map(({ id, label, icon: Icon }) => {
                  const active = themeId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setThemeOverride(id)}
                      aria-pressed={active}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors',
                        active
                          ? 'bg-foreground text-background'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clean preview stage */}
            <div className="border-border/60 bg-muted/40 relative flex flex-col items-center justify-center gap-2.5 overflow-hidden rounded-2xl border p-4">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.05]"
                style={{
                  backgroundImage:
                    'linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                }}
              />

              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Workout progress card preview"
                  className="shadow-card ring-border/50 relative z-10 max-h-[44dvh] w-auto max-w-full rounded-xl object-contain ring-1"
                />
              ) : (
                <div className="text-muted-foreground relative z-10 flex h-52 flex-col items-center justify-center gap-2 font-mono text-xs">
                  <Loader2 className="text-foreground h-4 w-4 animate-spin" />
                  Rendering card…
                </div>
              )}

              <span className="text-muted-foreground relative z-10 font-mono text-[10px] tracking-[0.16em] uppercase">
                {format.width} × {format.height} PNG
              </span>

              {isRendering && previewUrl && (
                <div className="bg-background/85 border-border/60 absolute top-2.5 right-2.5 z-20 rounded-full border p-1.5 backdrop-blur-md">
                  <Loader2 className="text-foreground h-3.5 w-3.5 animate-spin" />
                </div>
              )}
            </div>

            {error && (
              <p className="text-destructive font-mono text-xs">{error}</p>
            )}
          </div>

          {/* Minimal action bar */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-2">
              <Button
                className="glow-primary h-10 flex-1 gap-1.5 rounded-xl font-semibold transition-transform active:scale-[0.98]"
                onClick={handleShare}
                disabled={!rendered || isRendering || isSharing}
              >
                {isSharing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Share2 className="h-4 w-4" />
                )}
                Share
              </Button>
              <Button
                variant="outline"
                className="border-border/70 h-10 gap-1.5 rounded-xl"
                onClick={handleDownload}
                disabled={!rendered || isRendering}
              >
                <Download className="h-4 w-4" />
                <span>Save</span>
              </Button>
              <Button
                variant="outline"
                className="border-border/70 h-10 gap-1.5 rounded-xl"
                onClick={handleCopyCaption}
              >
                {captionCopied ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                <span>Caption</span>
              </Button>
            </div>
            <p className="text-muted-foreground text-center text-[11px]">
              Ready for Instagram Story, Feed, or WhatsApp.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export interface ShareProgressButtonProps {
  date: string;
  workouts: WorkoutEntry[];
  exercises: Exercise[];
  streak?: number;
  label?: string;
  className?: string;
  variant?: 'default' | 'outline' | 'ghost';
  size?: 'sm' | 'default' | 'icon';
}

/** Button + dialog combo for sharing a day of logged progress. */
export function ShareProgressButton({
  date,
  workouts,
  exercises,
  streak,
  label = 'Share progress',
  className,
  variant = 'outline',
  size = 'sm',
}: ShareProgressButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={cn('gap-1.5', className)}
        aria-label={label}
        title={label}
        onClick={() => setOpen(true)}
      >
        <Share2 className="h-3.5 w-3.5" />
        {size !== 'icon' && label}
      </Button>
      <ShareProgressDialog
        open={open}
        onOpenChange={setOpen}
        date={date}
        workouts={workouts}
        exercises={exercises}
        streak={streak}
      />
    </>
  );
}

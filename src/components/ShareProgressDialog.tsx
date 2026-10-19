import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import Model from 'react-body-highlighter';
import {
  Check,
  Copy,
  Download,
  Loader2,
  Moon,
  Share2,
  Sun,
  Zap,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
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
  const [formatId, setFormatId] = useState<ShareFormatId>('story');
  const [themeId, setThemeId] = useState<ShareThemeId>('dark');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rendered, setRendered] = useState<RenderedShareCard | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [captionCopied, setCaptionCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const renderTokenRef = useRef(0);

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

  // Reset transient UI state when the dialog is dismissed.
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
        toast.success('Shared! Pick Instagram to post your progress.');
      } else if (outcome === 'downloaded') {
        toast.success('Image saved. Post it to Instagram from your gallery.');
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
        <DialogContent className="flex max-h-[85dvh] w-[calc(100%-2rem)] flex-col gap-4 overflow-hidden rounded-lg p-4 sm:w-full sm:max-w-xl sm:p-6">
          <DialogHeader className="pr-8">
            <DialogTitle className="flex items-center gap-2">
              <Share2 className="text-primary h-4 w-4" /> Share progress
            </DialogTitle>
            <DialogDescription>
              {summary.dayLabel} — muscle map of the day, ready for Instagram.
            </DialogDescription>
          </DialogHeader>

          {/* Scrollable middle — keeps the header and actions on screen on mobile */}
          <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-1">
            {/* Format + theme controls */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <ToggleGroup
                type="single"
                size="sm"
                variant="outline"
                value={formatId}
                onValueChange={(value) => {
                  if (value) setFormatId(value as ShareFormatId);
                }}
                className="min-w-0 justify-start overflow-x-auto"
              >
                {SHARE_FORMAT_IDS.map((id) => (
                  <ToggleGroupItem key={id} value={id} className="gap-1.5">
                    {SHARE_FORMATS[id].label}
                    <span className="text-muted-foreground text-[10px]">
                      {SHARE_FORMATS[id].hint}
                    </span>
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>

              <ToggleGroup
                type="single"
                size="sm"
                variant="outline"
                value={themeId}
                onValueChange={(value) => {
                  if (value) setThemeId(value as ShareThemeId);
                }}
                className="justify-start"
              >
                <ToggleGroupItem value="dark" className="gap-1.5">
                  <Moon className="h-3.5 w-3.5" /> Dark
                </ToggleGroupItem>
                <ToggleGroupItem value="volt" className="gap-1.5">
                  <Zap className="h-3.5 w-3.5" /> Volt
                </ToggleGroupItem>
                <ToggleGroupItem value="light" className="gap-1.5">
                  <Sun className="h-3.5 w-3.5" /> Light
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            {/* Preview */}
            <div className="bg-secondary/40 border-border/60 relative flex flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border p-3">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Workout progress card preview"
                  className="max-h-[46vh] w-auto max-w-full rounded-md object-contain shadow-lg"
                />
              ) : (
                <div className="text-muted-foreground flex h-48 flex-col items-center justify-center gap-2 font-mono text-xs">
                  <Loader2 className="text-primary h-5 w-5 animate-spin" />
                  Building image…
                </div>
              )}
              <span className="text-muted-foreground font-mono text-[10px] tracking-wider uppercase">
                {format.label} · {format.width}×{format.height}
              </span>
              {isRendering && previewUrl && (
                <div className="bg-background/80 absolute top-2 right-2 rounded-full p-1.5 backdrop-blur">
                  <Loader2 className="text-primary h-3.5 w-3.5 animate-spin" />
                </div>
              )}
            </div>

            {error && (
              <p className="text-destructive font-mono text-xs">{error}</p>
            )}
          </div>

          {/* Actions */}
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Button
                className="flex-1 gap-1.5"
                onClick={handleShare}
                disabled={!rendered || isRendering || isSharing}
              >
                {isSharing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Share2 className="h-4 w-4" />
                )}
                Share to Instagram
              </Button>
              <Button
                variant="outline"
                className="gap-1.5"
                onClick={handleDownload}
                disabled={!rendered || isRendering}
              >
                <Download className="h-4 w-4" /> PNG
              </Button>
              <Button
                variant="outline"
                className="gap-1.5"
                onClick={handleCopyCaption}
              >
                {captionCopied ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                Caption
              </Button>
            </div>
            <p className="text-muted-foreground text-xs">
              Opens your phone's share sheet — pick Instagram, then choose Story
              or Feed. On desktop browsers that cannot share files, the PNG is
              downloaded instead so you can post it manually.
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

import { ArrowRight, Sparkles, TrendingUp, Trophy } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { NewWeightRecord } from '@/lib/gym-store';

export interface NewRecordModalProps {
  record: NewWeightRecord | null;
  onClose: () => void;
}

export function NewRecordModal({ record, onClose }: NewRecordModalProps) {
  return (
    <Dialog
      open={!!record}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="surface border-border/60 w-[calc(100%-2rem)] max-w-sm rounded-2xl p-6 text-center sm:w-full">
        {record && (
          <div className="space-y-5">
            <div className="flex flex-col items-center gap-3">
              <div className="bg-primary/10 ring-primary/20 relative flex h-16 w-16 items-center justify-center rounded-full ring-1">
                <Trophy className="text-primary h-8 w-8" aria-hidden="true" />
                <Sparkles
                  className="text-primary absolute -top-1 -right-1 h-4 w-4"
                  aria-hidden="true"
                />
              </div>

              <Badge className="bg-primary text-primary-foreground gap-1 px-2.5 py-0.5 font-mono text-[10px] tracking-widest uppercase">
                <TrendingUp className="h-3 w-3" aria-hidden="true" />
                New Personal Record
              </Badge>
            </div>

            <DialogHeader className="items-center text-center sm:text-center">
              <DialogTitle className="font-display text-2xl font-bold tracking-tight">
                Congrats! New Record
              </DialogTitle>
              <DialogDescription className="text-muted-foreground text-sm">
                You beat your all-time max on{' '}
                <span className="text-foreground font-semibold">
                  {record.exerciseName}
                </span>
                .
              </DialogDescription>
            </DialogHeader>

            <div className="border-border/60 bg-secondary/40 rounded-xl border p-4">
              <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
                <span className="font-display text-sm font-semibold">
                  {record.exerciseName}
                </span>
                {record.muscleGroup && (
                  <Badge
                    variant="outline"
                    className="text-[10px] tracking-widest uppercase"
                  >
                    {record.muscleGroup}
                  </Badge>
                )}
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <div className="border-border/50 bg-background/70 rounded-lg border px-3 py-2.5">
                  <div className="text-muted-foreground font-mono text-[10px] tracking-widest uppercase">
                    Previous
                  </div>
                  <div className="font-display text-muted-foreground mt-1 text-lg font-bold">
                    {record.previousWeight}kg
                  </div>
                </div>

                <div className="flex flex-col items-center gap-1">
                  <ArrowRight
                    className="text-primary h-4 w-4"
                    aria-hidden="true"
                  />
                  <span className="bg-primary text-primary-foreground rounded-full px-2 py-0.5 font-mono text-[10px] font-bold">
                    +{record.improvement}kg
                  </span>
                </div>

                <div className="border-primary/40 bg-primary/10 rounded-lg border px-3 py-2.5">
                  <div className="text-primary font-mono text-[10px] tracking-widest uppercase">
                    New PR
                  </div>
                  <div className="font-display text-foreground mt-1 text-xl font-bold">
                    {record.newWeight}kg
                  </div>
                </div>
              </div>

              {record.bestReps > 0 && (
                <p className="text-muted-foreground mt-3 font-mono text-xs">
                  Top set: {record.bestReps} × {record.newWeight}kg
                </p>
              )}
            </div>

            <Button
              type="button"
              onClick={onClose}
              size="lg"
              className="glow-primary w-full text-base font-semibold"
            >
              Keep Going
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

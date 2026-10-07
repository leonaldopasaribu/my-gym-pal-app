import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
  DrawerClose,
} from '@/components/ui/drawer';
import { useExercises } from '@/lib/gym-store';
import {
  MUSCLE_GROUPS,
  type Exercise,
  type MuscleGroup,
} from '@/lib/gym-types';
import { MuscleGroupPicker } from '@/components/MuscleGroupPicker';
import { WorkoutUtil } from '@/lib/workout-util';
import { toast } from 'sonner';
import { Loading } from '@/components/ui/loading';

const NOTES_PLACEHOLDER: Record<string, string> = {
  Cardio: 'Target pace, indoor/outdoor, machine type, etc.',
  Chest: 'Form cues, grip width, incline angle, etc.',
  Back: 'Form cues, grip type, cable vs barbell, etc.',
  Shoulders: 'Form cues, unilateral or bilateral, etc.',
  Biceps: 'Form cues, curl style, grip, supination cues, etc.',
  Triceps: 'Form cues, pushdown vs overhead, close grip, etc.',
  Forearms: 'Wrist curl style, grip trainer, farmer carry, etc.',
  Legs: 'Form cues, stance width, belt, etc.',
  Glutes: 'Form cues, hip hinge vs squat pattern, etc.',
  Core: 'Tempo, breathing cues, progression, etc.',
  Other: 'Notes, tips, progressions, etc.',
};

/**
 * Shared bottom-sheet form for creating and editing an exercise.
 * Creating is muscle-first (mirrors the workout logger): step 1 picks a muscle
 * group, step 2 fills in the form. Editing jumps straight to the form.
 * The inner <ExerciseForm> is mounted only while the sheet is open, so it
 * re-initialises from `editingExercise` on every open.
 */
export function ExerciseFormDialog({
  open,
  onOpenChange,
  editingExercise = null,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingExercise?: Exercise | null;
  onSaved?: (exercise?: Exercise) => void;
}) {
  const [isSaving, setIsSaving] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (isSaving) return;
    onOpenChange(nextOpen);
  };

  return (
    <Drawer open={open} onOpenChange={handleOpenChange}>
      <DrawerContent className="max-h-[90dvh]">
        <ExerciseForm
          editingExercise={editingExercise}
          onSavingChange={setIsSaving}
          onClose={() => onOpenChange(false)}
          onSaved={onSaved}
        />
      </DrawerContent>
    </Drawer>
  );
}

function ExerciseForm({
  editingExercise,
  onSavingChange,
  onClose,
  onSaved,
}: {
  editingExercise: Exercise | null;
  onSavingChange: (saving: boolean) => void;
  onClose: () => void;
  onSaved?: (exercise?: Exercise) => void;
}) {
  const { addExercise, updateExercise } = useExercises();
  const isCreating = !editingExercise;
  const [step, setStep] = useState<'muscle' | 'form'>(
    isCreating ? 'muscle' : 'form'
  );
  // True once the form step is reachable (edit starts there; create reaches it
  // after picking a muscle). Controls the "back to form" arrow on the muscle step.
  const [formReached, setFormReached] = useState(!isCreating);
  const [name, setName] = useState(editingExercise?.name ?? '');
  const [group, setGroup] = useState<MuscleGroup>(
    editingExercise?.muscleGroup ?? 'Chest'
  );
  const [notes, setNotes] = useState(editingExercise?.notes ?? '');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (isSaving) return;
    if (!name.trim()) return toast.error('Exercise name is required');

    const payload = {
      name: name.trim(),
      muscleGroup: group,
      notes: notes.trim() || undefined,
    };

    setIsSaving(true);
    onSavingChange(true);
    try {
      let saved: Exercise | undefined;
      if (editingExercise) {
        await updateExercise(editingExercise.id, payload);
        saved = { ...editingExercise, ...payload };
        toast.success(`"${payload.name}" updated`);
      } else {
        saved = await addExercise(payload);
        toast.success(`"${payload.name}" added`);
      }

      onClose();
      onSaved?.(saved);
    } finally {
      setIsSaving(false);
      onSavingChange(false);
    }
  };

  const title =
    step === 'muscle'
      ? 'Select Muscle Group'
      : editingExercise
        ? 'Edit Exercise'
        : 'Add Exercise';

  return (
    <>
      <DrawerHeader className="pb-2">
        <DrawerTitle className="font-display flex items-center gap-1 text-lg font-bold">
          {step === 'muscle' && formReached && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => setStep('form')}
              className="-ml-2 h-8 w-8 shrink-0"
              aria-label="Back to form"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          )}
          {title}
        </DrawerTitle>
      </DrawerHeader>

      {step === 'muscle' ? (
        <>
          <div className="flex-1 overflow-y-auto px-4 pb-4">
            <MuscleGroupPicker
              groups={MUSCLE_GROUPS.map((g) => ({ group: g }))}
              value={group}
              onChange={(next) => {
                setGroup(next);
                setFormReached(true);
                setStep('form');
              }}
            />
          </div>
          <DrawerFooter className="pt-2">
            <DrawerClose asChild>
              <Button variant="outline">Cancel</Button>
            </DrawerClose>
          </DrawerFooter>
        </>
      ) : (
        <>
          <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-2">
            <div className="space-y-2">
              <Label htmlFor="ex-name">Exercise name</Label>
              <Input
                id="ex-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  WorkoutUtil.isCardioGroup(group)
                    ? 'e.g. Treadmill, Outdoor Run, Hyrox…'
                    : 'e.g. Incline Dumbbell Press'
                }
                autoFocus
                disabled={isSaving}
              />
            </div>

            <div className="space-y-2">
              <Label>Primary muscle</Label>
              <button
                type="button"
                onClick={() => setStep('muscle')}
                disabled={isSaving}
                className="border-border/60 bg-background hover:border-primary/40 flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60"
              >
                <span className="text-sm font-medium">{group}</span>
                <ChevronRight className="text-muted-foreground h-4 w-4 shrink-0" />
              </button>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ex-notes">
                Notes <span className="text-muted-foreground"> (optional)</span>
              </Label>
              <Input
                id="ex-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  NOTES_PLACEHOLDER[group] ?? NOTES_PLACEHOLDER['Other']
                }
                disabled={isSaving}
              />
            </div>
          </div>

          <DrawerFooter className="pt-2">
            <Button
              onClick={handleSave}
              className="font-semibold"
              disabled={isSaving}
            >
              {isSaving ? (
                <Loading
                  size="sm"
                  label={editingExercise ? 'Updating...' : 'Saving...'}
                  className="flex-row gap-2"
                />
              ) : editingExercise ? (
                'Update'
              ) : (
                'Save'
              )}
            </Button>
            <DrawerClose asChild>
              <Button variant="outline" disabled={isSaving}>
                Cancel
              </Button>
            </DrawerClose>
          </DrawerFooter>
        </>
      )}
    </>
  );
}

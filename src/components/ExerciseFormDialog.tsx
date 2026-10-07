import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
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
 * Shared dialog for creating and editing an exercise.
 * Handles its own form state, validation, persistence and toasts.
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
  const { addExercise, updateExercise } = useExercises();
  // DialogContent unmounts while closed, so the form re-initialises from
  // `editingExercise` each time the dialog is opened (no effect needed).
  const [name, setName] = useState(editingExercise?.name ?? '');
  const [group, setGroup] = useState<MuscleGroup>(
    editingExercise?.muscleGroup ?? 'Chest'
  );
  const [notes, setNotes] = useState(editingExercise?.notes ?? '');
  const [isSaving, setIsSaving] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (isSaving) return;
    onOpenChange(nextOpen);
  };

  const handleSave = async () => {
    if (isSaving) return;
    if (!name.trim()) return toast.error('Exercise name is required');

    const payload = {
      name: name.trim(),
      muscleGroup: group,
      notes: notes.trim() || undefined,
    };

    setIsSaving(true);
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

      onOpenChange(false);
      onSaved?.(saved);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] rounded-xl sm:w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">
            {editingExercise ? 'Edit Exercise' : 'Add Exercise'}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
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
              disabled={isSaving}
            />
          </div>
          <div className="space-y-2">
            <Label>Primary muscle</Label>
            <div className="max-h-[45vh] overflow-y-auto pr-1">
              <MuscleGroupPicker
                groups={MUSCLE_GROUPS.map((g) => ({ group: g }))}
                value={group}
                onChange={setGroup}
                disabled={isSaving}
                compact
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ex-notes">Notes (optional)</Label>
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
        <DialogFooter>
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
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

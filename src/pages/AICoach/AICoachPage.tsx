import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUp,
  Calendar,
  Check,
  Copy,
  Flame,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  useExercises,
  useWorkouts,
  useRestDays,
  useUserProfile,
  epley1RM,
  entryTopWeight,
  entryVolume,
  entryTotalDistance,
  entryTotalDuration,
} from '@/lib/gym-store';
import {
  calculateAge,
  calculateBmi,
  formatFitnessGoalLabel,
  formatGenderLabel,
  type UserProfile,
} from '@/lib/body-metrics';
import { WorkoutUtil } from '@/lib/workout-util';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { CoachMessageContent } from './components/CoachMessageContent';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  tag?: 'plateau' | 'good' | 'plan' | 'info';
}

// ─── Plateau Detection Helpers ────────────────────────────────────────────────

function linearRegressionSlope(values: number[]): number {
  const n = values.length;
  if (n < 2) return 0;
  const meanX = (n - 1) / 2;
  const meanY = values.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - meanX) * (values[i] - meanY);
    den += (i - meanX) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

function withinDays<T extends { date: string }>(
  sessions: T[],
  days: number
): T[] {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = toISODate(cutoff);
  return sessions.filter((s) => s.date >= cutoffStr);
}

function detectStrengthPlateau(
  sessions: ReturnType<typeof useWorkouts>['workouts']
): { plateau: boolean; reason: string } {
  const recent = withinDays(sessions, 21)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-8);

  if (recent.length < 4)
    return {
      plateau: false,
      reason: 'not enough data (need >=4 sessions / 21 days)',
    };

  const e1RMs = recent.map((s) =>
    s.sets.reduce((m, set) => Math.max(m, epley1RM(set.weight, set.reps)), 0)
  );

  const slope = linearRegressionSlope(e1RMs);

  const overallBestE1RM = sessions
    .filter((s) => !recent.includes(s))
    .flatMap((s) => s.sets.map((set) => epley1RM(set.weight, set.reps)))
    .reduce((m, v) => Math.max(m, v), 0);

  const windowBestE1RM = Math.max(...e1RMs);
  const hasNewPR = windowBestE1RM > overallBestE1RM * 1.005;

  if (hasNewPR) return { plateau: false, reason: 'new PR achieved in window' };

  const mean = e1RMs.reduce((a, b) => a + b, 0) / e1RMs.length;
  const cv =
    mean > 0
      ? Math.sqrt(
          e1RMs.reduce((a, b) => a + (b - mean) ** 2, 0) / e1RMs.length
        ) / mean
      : 0;

  const plateau = slope < 0.3 && cv < 0.03;
  const reason = plateau
    ? `e1RM flat across last ${recent.length} sessions`
    : 'e1RM progressing';

  return { plateau, reason };
}

function detectCardioPlateau(
  sessions: ReturnType<typeof useWorkouts>['workouts']
): { plateau: boolean; reason: string } {
  const recent = withinDays(sessions, 21)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-6);

  if (recent.length < 3)
    return {
      plateau: false,
      reason: 'not enough data (need >=3 sessions / 21 days)',
    };

  const paceData = recent
    .map((s) => {
      const dur = entryTotalDuration(s);
      const dist = entryTotalDistance(s);
      if (dist > 0.1 && dur > 0) return dur / dist;
      return null;
    })
    .filter((v): v is number => v !== null);

  if (paceData.length >= 3) {
    const slope = linearRegressionSlope(paceData.map((v) => -v));
    const plateau = slope < 0.005;
    return {
      plateau,
      reason: plateau
        ? `pace steady across last ${paceData.length} sessions`
        : 'pace improving',
    };
  }

  const durations = recent.map(entryTotalDuration);
  const slope = linearRegressionSlope(durations);
  const plateau = slope < 1;
  return {
    plateau,
    reason: plateau
      ? `duration steady across last ${durations.length} sessions`
      : 'duration increasing',
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function detectTag(text: string): Message['tag'] {
  const lower = text.toLowerCase();
  if (
    lower.includes('plateau') ||
    lower.includes('stuck') ||
    lower.includes('stagnan')
  )
    return 'plateau';
  if (
    lower.includes('program') ||
    lower.includes('plan') ||
    lower.includes('minggu') ||
    lower.includes('interval')
  )
    return 'plan';
  if (
    lower.includes('bagus') ||
    lower.includes('great') ||
    lower.includes('progress') ||
    lower.includes('naik') ||
    lower.includes('solid')
  )
    return 'good';
  return 'info';
}

function toISODate(d: Date) {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
}

function calculateStreak(
  workouts: ReturnType<typeof useWorkouts>['workouts'],
  restDays: ReturnType<typeof useRestDays>['restDays']
): number {
  const activeDateSet = new Set([
    ...workouts.map((w) => w.date),
    ...restDays.map((r) => r.date),
  ]);
  let streak = 0;
  const cursor = new Date();
  if (!activeDateSet.has(toISODate(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDateSet.has(toISODate(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

// ─── Context Builder ──────────────────────────────────────────────────────────

function buildCoachingContext(
  exercises: ReturnType<typeof useExercises>['exercises'],
  workouts: ReturnType<typeof useWorkouts>['workouts'],
  restDays: ReturnType<typeof useRestDays>['restDays'],
  profile: UserProfile | null
): string {
  const profileParts: string[] = [];
  const genderLabel = formatGenderLabel(profile?.gender ?? null);
  const age = calculateAge(profile?.birthDate ?? null);
  const bmi = calculateBmi(
    profile?.heightCm ?? null,
    profile?.weightKg ?? null
  );
  const goalLabel = formatFitnessGoalLabel(profile?.fitnessGoal ?? null);

  if (genderLabel) profileParts.push(`Gender: ${genderLabel}`);
  if (age !== null) profileParts.push(`Umur: ${age} thn`);
  if (profile?.heightCm != null)
    profileParts.push(`Tinggi: ${profile.heightCm} cm`);
  if (profile?.weightKg != null)
    profileParts.push(`Berat: ${profile.weightKg} kg`);
  if (bmi) profileParts.push(`BMI: ${bmi.value.toFixed(1)} (${bmi.label})`);
  if (goalLabel) profileParts.push(`Goal: ${goalLabel}`);

  const profileSection =
    profileParts.length > 0
      ? `=== PROFIL TUBUH USER ===\n${profileParts.join(' | ')}\n\n`
      : '';

  if (exercises.length === 0) {
    return `${profileSection}User belum punya exercise data.`.trim();
  }

  const streak = calculateStreak(workouts, restDays);

  const thirtyAgo = new Date();
  thirtyAgo.setDate(thirtyAgo.getDate() - 30);
  const sessions30 = workouts.filter(
    (w) => w.date >= toISODate(thirtyAgo)
  ).length;
  const restCount30 = restDays.filter(
    (r) => r.date >= toISODate(thirtyAgo)
  ).length;

  const oneWeekAgo = toISODate(
    (() => {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      return d;
    })()
  );
  const twoWeeksAgo = toISODate(
    (() => {
      const d = new Date();
      d.setDate(d.getDate() - 14);
      return d;
    })()
  );

  const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]));

  const strengthWorkouts = workouts.filter((w) => {
    const ex = exMap[w.exerciseId];
    return ex && !WorkoutUtil.isCardioGroup(ex.muscleGroup);
  });
  const cardioWorkouts = workouts.filter((w) => {
    const ex = exMap[w.exerciseId];
    return ex && WorkoutUtil.isCardioGroup(ex.muscleGroup);
  });

  const volNow = strengthWorkouts
    .filter((w) => w.date >= oneWeekAgo)
    .reduce((m, w) => m + entryVolume(w), 0);
  const volPrev = strengthWorkouts
    .filter((w) => w.date >= twoWeeksAgo && w.date < oneWeekAgo)
    .reduce((m, w) => m + entryVolume(w), 0);
  const delta =
    volPrev > 0 ? `${(((volNow - volPrev) / volPrev) * 100).toFixed(0)}%` : '—';

  const cardioNow = cardioWorkouts.filter((w) => w.date >= oneWeekAgo);
  const totalCardioMin = cardioNow.reduce(
    (m, w) => m + entryTotalDuration(w),
    0
  );
  const totalCardioDist = cardioNow.reduce(
    (m, w) => m + entryTotalDistance(w),
    0
  );
  const cardioSummary =
    cardioNow.length > 0
      ? `Cardio 7 hari: ${cardioNow.length} sesi, ${totalCardioMin}min${totalCardioDist > 0 ? `, ${totalCardioDist.toFixed(1)}km` : ''}`
      : 'Cardio 7 hari: tidak ada sesi';

  const exerciseEntries = exercises
    .map((ex) => {
      const sessions = workouts
        .filter((w) => w.exerciseId === ex.id)
        .sort((a, b) => b.date.localeCompare(a.date));

      if (sessions.length === 0) {
        return {
          lastDate: '',
          plateau: false,
          line: `${ex.name} (${ex.muscleGroup}): belum ada sesi`,
        };
      }

      const lastDate = sessions[0].date;
      const isCardio = WorkoutUtil.isCardioGroup(ex.muscleGroup);

      if (isCardio) {
        const { plateau, reason } = detectCardioPlateau(sessions);
        const recent = sessions
          .slice(0, 3)
          .map((s) => {
            const dur = entryTotalDuration(s);
            const dist = entryTotalDistance(s);
            const pace = dist > 0 ? WorkoutUtil.formatPace(dur, dist) : null;
            return `${s.date}: ${dur}min${dist > 0 ? ` ${dist}km` : ''}${pace ? ` @${pace}` : ''}`;
          })
          .join(' | ');

        return {
          lastDate,
          plateau,
          line: `${ex.name} (${ex.muscleGroup}): ${plateau ? `PLATEAU (${reason})` : 'progressing'} | Recent: ${recent}`,
        };
      }

      const { plateau, reason } = detectStrengthPlateau(sessions);
      const maxE1RM = sessions.reduce((max, s) => {
        const e = s.sets.reduce(
          (m, set) => Math.max(m, epley1RM(set.weight, set.reps)),
          0
        );
        return Math.max(max, e);
      }, 0);

      const recent = sessions
        .slice(0, 3)
        .map(
          (s) =>
            `${s.date}: ${entryTopWeight(s)}kg x ${s.sets.reduce((m, set) => m + set.reps, 0)}reps (e1RM ~${s.sets.reduce((m, set) => Math.max(m, epley1RM(set.weight, set.reps)), 0).toFixed(1)}kg)`
        )
        .join(' | ');

      return {
        lastDate,
        plateau,
        line: `${ex.name} (${ex.muscleGroup}): best e1RM ~${maxE1RM.toFixed(1)}kg | ${plateau ? `PLATEAU (${reason})` : 'progressing'} | Recent: ${recent}`,
      };
    })
    .filter((entry) => entry.lastDate !== '')
    .sort((a, b) => {
      if (a.plateau !== b.plateau) return a.plateau ? -1 : 1;
      return b.lastDate.localeCompare(a.lastDate);
    });

  const activeSummaries = exerciseEntries.slice(0, 14).map((e) => e.line);
  const olderCount = Math.max(
    0,
    exerciseEntries.length - activeSummaries.length
  );

  const latestRest = restDays
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const restInsight = latestRest
    ? `${latestRest.date}${latestRest.note ? ` (${latestRest.note})` : ''}`
    : 'belum ada rest day tercatat';

  return `
${profileSection}=== DATA LATIHAN USER ===
Streak: ${streak} hari | Sesi 30 hari: ${sessions30} | Rest 30 hari: ${restCount30}
Strength volume minggu ini: ${volNow.toLocaleString()}kg (${delta !== '—' ? delta + ' vs minggu lalu' : 'belum ada pembanding'})
${cardioSummary}
Last rest day: ${restInsight}

=== EXERCISE AKTIF TERBARU${olderCount > 0 ? ` (+${olderCount} exercise lama tidak ditampilkan)` : ''} ===
${activeSummaries.length > 0 ? activeSummaries.join('\n') : 'Belum ada sesi latihan tercatat.'}
`.trim();
}

function countPlateaus(
  exercises: ReturnType<typeof useExercises>['exercises'],
  workouts: ReturnType<typeof useWorkouts>['workouts']
): number {
  return exercises.filter((ex) => {
    const isCardio = WorkoutUtil.isCardioGroup(ex.muscleGroup);
    const sessions = workouts
      .filter((w) => w.exerciseId === ex.id)
      .sort((a, b) => b.date.localeCompare(a.date));

    if (isCardio) return detectCardioPlateau(sessions).plateau;
    return detectStrengthPlateau(sessions).plateau;
  }).length;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const STARTER_PROMPTS = [
  {
    title: 'Analisis Progress',
    prompt: 'Analisis progress aku secara keseluruhan',
    icon: TrendingUp,
  },
  {
    title: 'Cek Plateau',
    prompt: 'Exercise mana yang lagi plateau?',
    icon: AlertTriangle,
  },
  {
    title: 'Improve Cardio',
    prompt: 'Gimana cara improve pace cardio aku?',
    icon: Flame,
  },
  {
    title: 'Rencana Minggu Depan',
    prompt: 'Program latihan minggu depan gimana?',
    icon: Calendar,
  },
] as const;

const FOLLOWUP_CHIPS = [
  'Volume aku udah optimal belum?',
  'Kapan waktu tepat buat deload?',
  'Balance cardio vs strength aku gimana?',
] as const;

const TAG_CONFIG = {
  plateau: {
    label: 'Plateau Detected',
    icon: AlertTriangle,
    className:
      'bg-amber-500/12 text-amber-700 border border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-300 dark:border-amber-500/25',
  },
  good: {
    label: 'Good Progress',
    icon: TrendingUp,
    className:
      'bg-emerald-500/12 text-emerald-700 border border-emerald-500/30 dark:bg-emerald-500/12 dark:text-emerald-300 dark:border-emerald-500/25',
  },
  plan: {
    label: 'Action Plan',
    icon: Lightbulb,
    className:
      'bg-sky-500/12 text-sky-700 border border-sky-500/30 dark:bg-sky-500/12 dark:text-sky-300 dark:border-sky-500/25',
  },
  info: {
    label: 'Insight',
    icon: Zap,
    className:
      'bg-secondary text-foreground border border-border/70 dark:bg-secondary/80',
  },
} as const;

// ─── Component ────────────────────────────────────────────────────────────────

export function AICoachPage() {
  const { exercises } = useExercises();
  const { workouts } = useWorkouts();
  const { restDays } = useRestDays();
  const { profile } = useUserProfile();

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [chatKey, setChatKey] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const plateauCount = useMemo(
    () => countPlateaus(exercises, workouts),
    [exercises, workouts]
  );

  const streak = useMemo(
    () => calculateStreak(workouts, restDays),
    [workouts, restDays]
  );

  const [thirtyDaysAgoIso] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toISODate(d);
  });

  const sessions30 = useMemo(
    () => workouts.filter((w) => w.date >= thirtyDaysAgoIso).length,
    [workouts, thirtyDaysAgoIso]
  );

  const goalLabel = formatFitnessGoalLabel(profile?.fitnessGoal ?? null);

  const coachingContext = useMemo(
    () => buildCoachingContext(exercises, workouts, restDays, profile),
    [exercises, workouts, restDays, profile]
  );

  const systemPrompt = useMemo(
    () =>
      `Kamu adalah Coach, partner gym personal di MyGymPal. Gaya bicara santai, akrab, campur Indonesia-Inggris seperlunya, padat, dan selalu merujuk ke data nyata user.

${coachingContext}

ATURAN FORMAT:
1. Jawab singkat, padat, dan tuntas tanpa bertele-tele.
2. Gunakan struktur yang rapi:
   - Paragraf pembuka 1 sampai 2 kalimat yang langsung menyebut angka nyata dari data user (nama latihan, tanggal, berat, pace, atau goal). Hindari istilah statistik kaku seperti slope atau CV; gunakan bahasa gym yang natural.
   - Baris kosong, lalu 2 sampai 3 poin langkah konkret memakai format "1. **Judul singkat**: aksi spesifik dengan angka target."
   - Baris kosong, lalu 1 kalimat penutup singkat yang personal menyemangati sesuai situasi user hari ini.
3. Jangan gunakan tabel markdown, nested list, atau tanda pemisah garis. Gunakan **bold** hanya untuk angka kunci dan nama aksi.
4. Jika data belum cukup, jujur katakan belum cukup data dan sarankan sesi apa yang perlu dicatat.
5. Jika user bertanya di luar topik gym, latihan, nutrisi latihan, atau recovery, tolak santai: "Wkwk itu di luar ranah gym gue bro. Mau bahas progress latihan atau program minggu depan aja?"`,
    [coachingContext]
  );

  useEffect(() => {
    if (exercises.length > 0 && messages.length === 0) {
      const hasRecentRest = restDays.some((r) => {
        const d = new Date();
        d.setDate(d.getDate() - 7);
        return r.date >= toISODate(d);
      });

      const text =
        plateauCount > 0
          ? `Yo! Data latihan kamu udah kebaca. Ada **${plateauCount} exercise** yang lagi datar trennya, yuk kita pecahin bareng. Pilih topik di bawah atau langsung tanya aja.`
          : hasRecentRest
            ? `Yo! Data latihan dan pola recovery kamu udah siap dianalisis. Progress terlihat **solid**. Pilih topik cepat di bawah atau tanya apa aja soal latihanmu.`
            : `Yo! Data latihan kamu udah kebaca dan progressnya terlihat **solid**. Mau analisis latihan, cek volume, atau bikin rencana minggu depan?`;

      (async () => {
        setMessages([
          {
            id: `greeting-${chatKey}`,
            role: 'assistant',
            content: text,
            tag: plateauCount > 0 ? 'plateau' : 'good',
          },
        ]);
      })();
    }
  }, [exercises.length, plateauCount, restDays, chatKey, messages.length]);

  useEffect(() => {
    if (messages.length > 1 || isLoading) {
      messagesEndRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'end',
      });
    }
  }, [messages.length, isLoading]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text.replace(/\*\*/g, ''));
      setCopiedId(id);
      toast.success('Copied to clipboard');
      setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1800);
    } catch {
      toast.error('Could not copy message');
    }
  };

  const handleReset = () => {
    setMessages([]);
    setError(null);
    setChatKey((k) => k + 1);
  };

  const handleSend = async (text?: string) => {
    const userText = (text ?? input).trim();
    if (!userText || isLoading) return;

    setInput('');
    setError(null);
    setIsLoading(true);

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: userText,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;

      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-coach`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            system: systemPrompt,
            messages: nextMessages
              .filter(
                (m) =>
                  !m.id.startsWith('greeting-') && m.content !== 'No response.'
              )
              .map(({ role, content }) => ({ role, content })),
          }),
        }
      );

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || `Error ${res.status}`);
      }

      const data = await res.json();
      const replyText = data.content?.[0]?.text;

      if (!replyText) {
        throw new Error('Gagal dapat respons dari Coach. Coba lagi ya.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: replyText,
          tag: detectTag(replyText),
        },
      ]);
    } catch (err) {
      console.error('Coaching Error:', err);
      setError(
        err instanceof Error ? err.message : 'Terjadi kesalahan, coba lagi.'
      );
      setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
    } finally {
      setIsLoading(false);
    }
  };

  const showStarterGrid = messages.length <= 1 && !isLoading;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-2xl font-bold tracking-tight">
              AI Coach
            </h2>
            <span className="border-border/70 bg-secondary/70 text-foreground inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wider uppercase">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-emerald-500"
              />
              Live Data
            </span>
          </div>
          <p className="text-muted-foreground mt-0.5 text-sm">
            Coaching grounded in your workouts, recovery, and body profile.
          </p>
        </div>

        {messages.length > 1 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleReset}
            disabled={isLoading}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            New Chat
          </Button>
        )}
      </div>

      {/* Live context snapshot strip */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="border-border/60 bg-card text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] tabular-nums">
          <Activity className="text-foreground h-3 w-3" aria-hidden="true" />
          {sessions30} sessions / 30d
        </span>
        <span className="border-border/60 bg-card text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] tabular-nums">
          <Flame className="text-foreground h-3 w-3" aria-hidden="true" />
          {streak}d streak
        </span>
        {goalLabel && (
          <span className="border-border/60 bg-card text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px]">
            <Target className="text-foreground h-3 w-3" aria-hidden="true" />
            {goalLabel}
          </span>
        )}
        {plateauCount > 0 && (
          <button
            type="button"
            disabled={isLoading}
            onClick={() => handleSend('Exercise mana yang lagi plateau?')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/12 px-3 py-1 font-mono text-[11px] font-medium text-amber-700 transition-all hover:bg-amber-500/20 active:scale-95 disabled:opacity-50 dark:text-amber-300"
          >
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            {plateauCount} plateau
          </button>
        )}
      </div>

      {/* Main chat studio card */}
      <Card className="surface border-border/60 flex h-[calc(100dvh-21rem)] max-h-160 min-h-104 flex-col overflow-hidden">
        {/* Scrollable messages area */}
        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {messages.length === 0 && (
            <div className="grid h-full place-items-center py-8 text-center">
              <div className="space-y-3">
                <div className="bg-secondary mx-auto grid h-12 w-12 place-items-center rounded-2xl">
                  <Sparkles
                    className="text-foreground h-5 w-5"
                    aria-hidden="true"
                  />
                </div>
                <p className="text-muted-foreground text-sm">
                  {exercises.length === 0
                    ? 'Add an exercise in Library first to unlock AI Coach.'
                    : 'Loading your training data...'}
                </p>
              </div>
            </div>
          )}

          {messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="bg-foreground text-background max-w-[85%] rounded-2xl rounded-br-sm px-4 py-2.5 text-sm leading-relaxed font-medium shadow-xs sm:max-w-[75%]">
                    {msg.content}
                  </div>
                </div>
              );
            }

            const tagCfg = msg.tag ? TAG_CONFIG[msg.tag] : null;
            const TagIcon = tagCfg?.icon;

            return (
              <div key={msg.id} className="flex items-start gap-3">
                <div className="bg-foreground text-background mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full shadow-xs">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                </div>

                <div className="border-border/60 bg-secondary/35 min-w-0 flex-1 rounded-2xl rounded-tl-sm border p-4">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    {tagCfg && TagIcon ? (
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase',
                          tagCfg.className
                        )}
                      >
                        <TagIcon className="h-3 w-3" aria-hidden="true" />
                        {tagCfg.label}
                      </span>
                    ) : (
                      <span className="text-muted-foreground font-mono text-[10px] tracking-wider uppercase">
                        Coach
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopy(msg.id, msg.content)}
                      aria-label="Copy response"
                      className="text-muted-foreground hover:bg-secondary hover:text-foreground inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors"
                    >
                      {copiedId === msg.id ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <CoachMessageContent content={msg.content} />
                </div>
              </div>
            );
          })}

          {/* Starter prompt cards inside canvas before first user message */}
          {showStarterGrid && exercises.length > 0 && (
            <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
              {STARTER_PROMPTS.map(({ title, prompt, icon: Icon }) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  className="group border-border/60 bg-card/80 hover:border-foreground/30 hover:bg-card flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-left transition-all duration-150 active:scale-[0.98]"
                >
                  <span className="bg-secondary text-foreground group-hover:bg-foreground group-hover:text-background grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold">{title}</p>
                    <p className="text-muted-foreground mt-0.5 line-clamp-1 text-xs">
                      {prompt}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Typing indicator */}
          {isLoading && (
            <div className="flex items-start gap-3">
              <div className="bg-foreground text-background mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full shadow-xs">
                <Sparkles
                  className="h-3.5 w-3.5 animate-pulse"
                  aria-hidden="true"
                />
              </div>
              <div className="border-border/60 bg-secondary/35 inline-flex items-center gap-2.5 rounded-2xl rounded-tl-sm border px-4 py-3">
                <div className="flex items-center gap-1">
                  {[0, 150, 300].map((delay) => (
                    <span
                      key={delay}
                      className="bg-foreground/60 h-1.5 w-1.5 animate-pulse rounded-full"
                      style={{ animationDelay: `${delay}ms` }}
                    />
                  ))}
                </div>
                <span className="text-muted-foreground font-mono text-[11px]">
                  Analyzing your log...
                </span>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/10 text-destructive flex items-start gap-2 rounded-xl border p-3 text-xs"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick follow-up chips + pill composer */}
        <div className="border-border/60 bg-card/70 space-y-2.5 border-t p-3 backdrop-blur-sm sm:p-3.5">
          {!showStarterGrid && (
            <div className="flex [scrollbar-width:none] gap-1.5 overflow-x-auto pb-0.5 [&::-webkit-scrollbar]:hidden">
              {FOLLOWUP_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleSend(chip)}
                  className="border-border/70 bg-secondary/50 text-muted-foreground hover:border-foreground/30 hover:text-foreground shrink-0 cursor-pointer rounded-full border px-3 py-1 text-[11px] font-medium transition-colors disabled:opacity-40"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="border-border/80 bg-background focus-within:border-foreground/50 flex items-center gap-2 rounded-full border py-1.5 pr-1.5 pl-4 transition-colors"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask your coach anything..."
              aria-label="Message AI Coach"
              disabled={isLoading || exercises.length === 0}
              className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-base outline-none disabled:opacity-50"
            />
            <Button
              type="submit"
              size="icon"
              disabled={isLoading || !input.trim() || exercises.length === 0}
              aria-label="Send message"
              className="glow-primary h-9 w-9 shrink-0"
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}

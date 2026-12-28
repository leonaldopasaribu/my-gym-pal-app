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
} from '@/lib/gym-store';
import { formatFitnessGoalLabel } from '@/lib/body-metrics';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { CoachMessageContent } from './components/CoachMessageContent';
import {
  buildCoachingContext,
  calculateStreak,
  countPlateaus,
  detectTag,
  toISODate,
  type CoachMessageTag,
} from './coach-analytics';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  tag?: CoachMessageTag;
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
            className="press-spring inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/12 px-3 py-1 font-mono text-[11px] font-medium text-amber-700 hover:bg-amber-500/20 disabled:opacity-50 dark:text-amber-300"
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
                  className="press-spring group border-border/60 bg-card/80 hover:border-foreground/30 hover:bg-card flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-left"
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

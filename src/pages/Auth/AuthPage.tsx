import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ThemeToggle } from '@/components/ThemeToggle';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import { toast } from 'sonner';
import { AuthHeroSlider } from './components/AuthHeroSlider';

export default function AuthPage() {
  const navigate = useNavigate();
  const { session, isLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isLoading && session) navigate('/', { replace: true });
  }, [session, isLoading, navigate]);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/` },
    });
    setBusy(false);
    if (error) {
      if (error.message.toLowerCase().includes('already')) {
        toast.error('Email already registered', {
          description: 'Try signing in instead.',
        });
      } else {
        toast.error(error.message);
      }
      return;
    }
    toast.success('Account created — let’s get to work 💪');
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setBusy(false);
    if (error) {
      toast.error('Sign in failed', { description: error.message });
      return;
    }
    toast.success('Welcome back 🔥');
  };

  return (
    <div className="relative min-h-dvh overflow-x-clip">
      {/* Layered background — same language as the app header */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
          maskImage:
            'radial-gradient(ellipse at center, black 25%, transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        className="bg-foreground/5 pointer-events-none absolute -top-24 left-[15%] h-72 w-[40%] rounded-full blur-3xl"
      />
      <div
        aria-hidden="true"
        className="bg-foreground/5 pointer-events-none absolute right-[10%] -bottom-24 h-72 w-[40%] rounded-full blur-3xl"
      />

      <main className="relative mx-auto flex min-h-dvh max-w-[1600px] flex-col lg:grid lg:grid-cols-[1.15fr_1fr] lg:items-stretch">
        {/* ── Responsive Hero Slider: top banner on mobile/tablet, full-height panel on desktop ── */}
        <div className="w-full sm:px-6 sm:pt-6 lg:flex lg:p-6">
          <AuthHeroSlider className="shadow-card h-[42dvh] max-h-[360px] min-h-[292px] rounded-b-[28px] sm:mx-auto sm:h-[340px] sm:max-h-none sm:max-w-xl sm:rounded-3xl sm:ring-1 sm:ring-black/10 lg:h-full lg:min-h-[600px] lg:max-w-none lg:flex-1 lg:rounded-3xl dark:sm:ring-white/10" />
        </div>

        {/* ── Auth Form Panel ── */}
        <div className="relative z-20 mt-4 flex flex-1 flex-col items-center justify-start px-4 pb-8 sm:mt-6 sm:justify-center sm:px-6 lg:mt-0 lg:p-10">
          <div className="w-full max-w-md">
            <Card className="surface border-border/60 shadow-card animate-fade-up rounded-2xl p-5 sm:p-6">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <h1 className="font-display text-xl font-bold tracking-tight sm:text-2xl">
                    {activeTab === 'signin'
                      ? 'Welcome back'
                      : 'Create your account'}
                  </h1>
                  <p className="text-muted-foreground mt-0.5 text-xs sm:text-sm">
                    {activeTab === 'signin'
                      ? 'Sign in to pick up right where you left off.'
                      : 'Start logging sets, plates, and PRs in seconds.'}
                  </p>
                </div>
                <ThemeToggle
                  variant="outline"
                  className="border-border/60 h-9 w-9 shrink-0 rounded-full"
                />
              </div>

              <Tabs
                value={activeTab}
                onValueChange={(value) =>
                  setActiveTab(value === 'signup' ? 'signup' : 'signin')
                }
              >
                <TabsList className="bg-muted/60 relative mb-6 grid w-full grid-cols-2 rounded-full p-1">
                  <TabsTrigger
                    value="signin"
                    className="data-[state=active]:bg-foreground data-[state=active]:text-background gap-1.5 rounded-full transition-colors duration-200"
                  >
                    Sign In
                  </TabsTrigger>
                  <TabsTrigger
                    value="signup"
                    className="data-[state=active]:bg-foreground data-[state=active]:text-background gap-1.5 rounded-full transition-colors duration-200"
                  >
                    Sign Up
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="signin" className="animate-fade-up">
                  <form onSubmit={handleSignIn} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="email-in">Email</Label>
                      <div className="border-border bg-input/40 focus-within:border-foreground/50 focus-within:ring-foreground/10 flex items-center gap-2 rounded-xl border px-3 transition-colors duration-200 focus-within:ring-4">
                        <Mail className="text-muted-foreground h-4 w-4 shrink-0" />
                        <Input
                          id="email-in"
                          type="email"
                          autoComplete="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Enter your email"
                          className="h-11 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pw-in">Password</Label>
                      <div className="border-border bg-input/40 focus-within:border-foreground/50 focus-within:ring-foreground/10 flex items-center gap-2 rounded-xl border px-3 transition-colors duration-200 focus-within:ring-4">
                        <Lock className="text-muted-foreground h-4 w-4 shrink-0" />
                        <Input
                          id="pw-in"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="h-11 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={
                            showPassword ? 'Hide password' : 'Show password'
                          }
                          className="text-muted-foreground hover:text-foreground shrink-0 transition-colors"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    <Button
                      type="submit"
                      disabled={busy}
                      size="lg"
                      className="glow-primary w-full font-semibold transition-transform active:scale-[0.98]"
                    >
                      {busy ? (
                        <span className="flex items-center justify-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Signing in...
                        </span>
                      ) : (
                        'Sign In'
                      )}
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="signup" className="animate-fade-up">
                  <form onSubmit={handleSignUp} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="email-up">Email</Label>
                      <div className="border-border bg-input/40 focus-within:border-foreground/50 focus-within:ring-foreground/10 flex items-center gap-2 rounded-xl border px-3 transition-colors duration-200 focus-within:ring-4">
                        <Mail className="text-muted-foreground h-4 w-4 shrink-0" />
                        <Input
                          id="email-up"
                          type="email"
                          autoComplete="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Enter your email"
                          className="h-11 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pw-up">Password</Label>
                      <div className="border-border bg-input/40 focus-within:border-foreground/50 focus-within:ring-foreground/10 flex items-center gap-2 rounded-xl border px-3 transition-colors duration-200 focus-within:ring-4">
                        <Lock className="text-muted-foreground h-4 w-4 shrink-0" />
                        <Input
                          id="pw-up"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="h-11 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={
                            showPassword ? 'Hide password' : 'Show password'
                          }
                          className="text-muted-foreground hover:text-foreground shrink-0 transition-colors"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                      <p className="text-muted-foreground pl-1 text-xs">
                        At least 6 characters.
                      </p>
                    </div>
                    <Button
                      type="submit"
                      disabled={busy}
                      size="lg"
                      className="glow-primary w-full font-semibold transition-transform active:scale-[0.98]"
                    >
                      {busy ? (
                        <span className="flex items-center justify-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Sign up...
                        </span>
                      ) : (
                        'Sign Up'
                      )}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </Card>

            <p className="text-muted-foreground mt-4 flex items-center justify-center gap-1.5 text-xs">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              Synced automatically — nothing to export, nothing to lose.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

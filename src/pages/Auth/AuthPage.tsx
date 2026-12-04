import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import { BrandLogo } from '@/components/BrandLogo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useIsMobile } from '@/hooks/use-mobile';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import { toast } from 'sonner';
import { AUTH_SLIDES } from './auth-slides';
import { AuthHeroSlider } from './components/AuthHeroSlider';

type AuthMode = 'signin' | 'signup';

export default function AuthPage() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { session, isLoading } = useAuth();

  const [activeSlide, setActiveSlide] = useState(0);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isLoading && session) navigate('/', { replace: true });
  }, [session, isLoading, navigate]);

  const openAuth = (nextMode: AuthMode) => {
    setMode(nextMode);
    setAuthModalOpen(true);
  };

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

  const currentSlide = AUTH_SLIDES[activeSlide] ?? AUTH_SLIDES[0];

  const authFormBody = (
    <form
      onSubmit={mode === 'signin' ? handleSignIn : handleSignUp}
      className="space-y-4"
    >
      <div className="space-y-1.5">
        <Label htmlFor="auth-email" className="text-xs font-medium">
          Email
        </Label>
        <div className="border-border/80 bg-secondary/50 focus-within:border-foreground focus-within:bg-background flex items-center gap-2.5 rounded-xl border px-3.5 transition-colors">
          <Mail className="text-muted-foreground h-4 w-4 shrink-0" />
          <Input
            id="auth-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-11 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="auth-password" className="text-xs font-medium">
          Password
        </Label>
        <div className="border-border/80 bg-secondary/50 focus-within:border-foreground focus-within:bg-background flex items-center gap-2.5 rounded-xl border px-3.5 transition-colors">
          <Lock className="text-muted-foreground h-4 w-4 shrink-0" />
          <Input
            id="auth-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete={
              mode === 'signin' ? 'current-password' : 'new-password'
            }
            required
            minLength={mode === 'signup' ? 6 : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              mode === 'signin'
                ? 'Enter your password'
                : 'At least 6 characters'
            }
            className="h-11 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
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
        className="mt-2 h-12 w-full rounded-full text-sm font-semibold tracking-wide transition-transform active:scale-[0.98]"
      >
        {busy ? (
          <span className="flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            {mode === 'signin' ? 'Signing in...' : 'Creating account...'}
          </span>
        ) : mode === 'signin' ? (
          'Sign In'
        ) : (
          'Join Us'
        )}
      </Button>

      <div className="pt-1 text-center text-sm">
        <span className="text-muted-foreground">
          {mode === 'signin' ? 'New to My Gym Pal? ' : 'Already a member? '}
        </span>
        <button
          type="button"
          onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
          className="text-foreground font-semibold underline-offset-4 hover:underline"
        >
          {mode === 'signin' ? 'Join Us' : 'Sign In'}
        </button>
      </div>

      <p className="text-muted-foreground/80 flex items-center justify-center gap-1.5 pt-1 text-xs">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
        Synced automatically — nothing to lose.
      </p>
    </form>
  );

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-zinc-950 text-white">
      {/* Full-screen Nike Run Club-style background image slider */}
      <AuthHeroSlider
        paused={authModalOpen}
        onSlideChange={setActiveSlide}
        className="absolute inset-0"
      />

      {/* Subtle top-right theme toggle for the app */}
      <div className="absolute top-3.5 right-4 z-30 sm:top-5 sm:right-8 lg:top-7 lg:right-14">
        <ThemeToggle
          variant="ghost"
          className="h-9 w-9 rounded-full text-white/75 hover:bg-white/10 hover:text-white"
        />
      </div>

      {/* Bottom Nike Run Club-style brand copy + dual pill CTA buttons */}
      <main className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-6 pb-10 sm:px-8 sm:pb-12 lg:px-14 lg:pb-14">
        <div className="pointer-events-auto max-w-md lg:max-w-lg">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-zinc-950 shadow-lg sm:h-11 sm:w-11">
              <BrandLogo className="h-7 w-7 sm:h-8 sm:w-8" />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-4xl">
              My Gym Pal
            </h1>
          </div>
          <p
            key={currentSlide.id}
            className="animate-fade-up mt-1.5 text-xl leading-snug font-normal text-white/65 sm:text-2xl lg:text-[28px] lg:leading-[1.25]"
          >
            {currentSlide.tagline}
          </p>

          <div className="mt-7 grid grid-cols-2 gap-3.5 sm:max-w-[400px]">
            <button
              type="button"
              onClick={() => openAuth('signup')}
              className="h-14 rounded-full bg-white px-6 text-base font-semibold text-zinc-950 transition-all hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black focus-visible:outline-none active:scale-[0.98]"
            >
              Join Us
            </button>
            <button
              type="button"
              onClick={() => openAuth('signin')}
              className="h-14 rounded-full border border-white/80 bg-white/5 px-6 text-base font-semibold text-white backdrop-blur-xs transition-all hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black focus-visible:outline-none active:scale-[0.98]"
            >
              Sign In
            </button>
          </div>
        </div>
      </main>

      {/* Phone: Native Bottom Sheet Drawer · iPad & Desktop: Centered Clean Dialog */}
      {isMobile ? (
        <Drawer open={authModalOpen} onOpenChange={setAuthModalOpen}>
          <DrawerContent className="bg-background rounded-t-[28px] px-6 pb-8">
            <DrawerHeader className="px-0 pt-5 pb-4 text-left">
              <DrawerTitle className="font-display text-2xl font-bold tracking-tight">
                {mode === 'signin' ? 'Welcome back' : 'Join My Gym Pal'}
              </DrawerTitle>
              <DrawerDescription>
                {mode === 'signin'
                  ? 'Sign in to continue your training log.'
                  : 'Create your free account and start logging.'}
              </DrawerDescription>
            </DrawerHeader>
            {authFormBody}
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={authModalOpen} onOpenChange={setAuthModalOpen}>
          <DialogContent className="bg-background border-border/60 rounded-3xl p-7 sm:max-w-[420px]">
            <DialogHeader className="pb-2 text-left">
              <DialogTitle className="font-display text-2xl font-bold tracking-tight">
                {mode === 'signin' ? 'Welcome back' : 'Join My Gym Pal'}
              </DialogTitle>
              <DialogDescription>
                {mode === 'signin'
                  ? 'Sign in to continue your training log.'
                  : 'Create your free account and start logging.'}
              </DialogDescription>
            </DialogHeader>
            {authFormBody}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

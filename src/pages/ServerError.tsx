import { useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { ServerCrash, RefreshCw, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ROUTE_URL } from '@/constants/route-url';
import AppFooter from '@/components/AppFooter';

interface ServerErrorProps {
  /** Set true for a scheduled "under maintenance" page, not a real 500 error */
  maintenance?: boolean;
}

const ServerErrorPage = ({ maintenance = false }: ServerErrorProps) => {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (!maintenance) {
      console.error('500 Error: Server encountered an internal error.');
    }
  }, [maintenance]);

  // Animated grid background — same as NotFound
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf: number;
    let tick = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const size = 48;
      const cols = Math.ceil(canvas.width / size) + 1;
      const rows = Math.ceil(canvas.height / size) + 1;

      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;

      for (let x = 0; x < cols; x++) {
        for (let y = 0; y < rows; y++) {
          const pulse =
            Math.sin(tick * 0.01 + x * 0.3) * Math.cos(tick * 0.008 + y * 0.3);
          if (pulse > 0.7) {
            ctx.globalAlpha = (pulse - 0.7) * 0.5;
            ctx.fillStyle = 'rgba(255,255,255,1)';
            ctx.fillRect(x * size - 1, y * size - 1, 2, 2);
          }
        }
      }

      ctx.globalAlpha = 1;
      ctx.beginPath();
      for (let x = 0; x <= cols; x++) {
        ctx.moveTo(x * size, 0);
        ctx.lineTo(x * size, canvas.height);
      }
      for (let y = 0; y <= rows; y++) {
        ctx.moveTo(0, y * size);
        ctx.lineTo(canvas.width, y * size);
      }
      ctx.stroke();

      tick++;
      raf = requestAnimationFrame(draw);
    };

    draw();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleRetry = () => {
    setRetrying(true);
    window.location.reload();
  };

  const code = maintenance ? '503' : '500';
  const title = maintenance
    ? "We'll be right back."
    : 'Something dropped mid-set.';
  const description = maintenance
    ? "We're running some maintenance to keep things running smoothly. Please check back in a few minutes."
    : "Our server hit an internal error. Our team's been notified — try refreshing in a moment.";

  return (
    <div className="bg-background relative flex min-h-screen flex-col items-center justify-center overflow-hidden">
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0"
        aria-hidden
      />

      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 60% 60% at 50% 50%, transparent 30%, hsl(0 0% 6% / 0.85) 100%)',
        }}
        aria-hidden
      />

      <div className="relative z-10 flex max-w-md flex-col items-center gap-8 px-6 text-center">
        <div className="relative select-none">
          <span
            className="font-display leading-none font-bold tracking-tighter"
            style={{
              fontSize: 'clamp(7rem, 22vw, 13rem)',
              letterSpacing: '-0.05em',
              background:
                'linear-gradient(to bottom, hsl(0 0% 98%) 0%, hsl(0 0% 98%) 45%, hsl(0 0% 35%) 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
            }}
          >
            {code}
          </span>
        </div>

        <div className="-mt-4 flex flex-col items-center gap-3">
          <div className="border-border/60 bg-secondary/40 flex items-center gap-2 rounded-full border px-3 py-1.5">
            <ServerCrash className="text-primary h-3.5 w-3.5" />
            <span className="text-muted-foreground font-mono text-[11px] tracking-widest uppercase">
              {maintenance ? 'Under maintenance' : 'Server error'}
            </span>
          </div>

          <h1 className="font-display text-foreground text-xl font-bold">
            {title}
          </h1>
          <p className="text-muted-foreground text-sm leading-relaxed">
            {description}
          </p>
        </div>

        <AppFooter />
      </div>
    </div>
  );
};

export default ServerErrorPage;

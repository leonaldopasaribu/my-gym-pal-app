import { lazy, Suspense, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { ThemeProvider } from 'next-themes';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider, useAuth } from '@/hooks/use-auth.tsx';
import { Loading } from './components/ui/loading.tsx';
import { ROUTE_URL } from './constants/route-url.ts';
import { Analytics } from '@vercel/analytics/react';
import { dismissAppSplash } from '@/lib/splash';

const Index = lazy(() => import('./pages/Index.tsx'));
const AuthPage = lazy(() => import('./pages/Auth/AuthPage.tsx'));
const NotFound = lazy(() => import('./pages/NotFound.tsx'));
const Workouts = lazy(() => import('./pages/Workouts/WorkoutsPage.tsx'));
const ServerErrorPage = lazy(() => import('./pages/ServerError.tsx'));
const AICoachPage = lazy(() =>
  import('./pages/AICoach/AICoachPage.tsx').then((m) => ({
    default: m.AICoachPage,
  }))
);
const DashboardPage = lazy(() =>
  import('./pages/Dashboard/DashboardPage.tsx').then((m) => ({
    default: m.DashboardPage,
  }))
);
const ExerciseManagerPage = lazy(() =>
  import('./pages/ExerciseManager/ExerciseManagerPage.tsx').then((m) => ({
    default: m.ExerciseManagerPage,
  }))
);
const PersonalRecordsPage = lazy(() =>
  import('./pages/PersonalRecords/PersonalRecordsPage.tsx').then((m) => ({
    default: m.PersonalRecordsPage,
  }))
);
const ProgressViewPage = lazy(() =>
  import('./pages/ProgressView/ProgressViewPage.tsx').then((m) => ({
    default: m.ProgressViewPage,
  }))
);
const WorkoutLoggerPage = lazy(() =>
  import('./pages/WorkoutLogger/WorkoutLoggerPage.tsx').then((m) => ({
    default: m.WorkoutLoggerPage,
  }))
);

const queryClient = new QueryClient();

// TODO: In the future, we can use feature flag dari Supabase
const isUnderMaintenance = false;

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);

  return null;
}

function SplashReady({ ready }: { ready: boolean }) {
  useEffect(() => {
    if (ready) dismissAppSplash();
  }, [ready]);

  return null;
}

function AuthSplashReady() {
  const { isLoading } = useAuth();
  return <SplashReady ready={!isLoading} />;
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session, isLoading } = useAuth();
  if (isLoading) {
    return null;
  }
  if (!session) return <Navigate to={ROUTE_URL.AUTH} replace />;
  return <>{children}</>;
}

function AppRoutes() {
  if (isUnderMaintenance) {
    return (
      <Suspense fallback={<Loading fullPage size="md" />}>
        <Routes>
          <Route path="*" element={<ServerErrorPage />} />
        </Routes>
        <SplashReady ready={true} />
      </Suspense>
    );
  }

  return (
    <AuthProvider>
      <Suspense fallback={<Loading fullPage size="md" />}>
        <Routes>
          <Route path={ROUTE_URL.AUTH} element={<AuthPage />} />
          <Route
            path={ROUTE_URL.DASHBOARD}
            element={
              <ProtectedRoute>
                <Index />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route
              path={ROUTE_URL.WORKOUT_LOGGER}
              element={<WorkoutLoggerPage />}
            />
            <Route
              path={ROUTE_URL.EXERCISE_MANAGER}
              element={<ExerciseManagerPage />}
            />
            <Route
              path={ROUTE_URL.PROGRESS_VIEW}
              element={<ProgressViewPage />}
            />
            <Route
              path={ROUTE_URL.PERSONAL_RECORDS}
              element={<PersonalRecordsPage />}
            />
            <Route path={ROUTE_URL.AI_COACH} element={<AICoachPage />} />
          </Route>
          <Route path={ROUTE_URL.SERVER_ERROR} element={<ServerErrorPage />} />

          <Route
            path={ROUTE_URL.WORKOUTS}
            element={
              <ProtectedRoute>
                <Workouts />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
        <AuthSplashReady />
      </Suspense>
    </AuthProvider>
  );
}

const App = () => (
  <>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
        <TooltipProvider>
          <Toaster />
          <Sonner position="top-center" />
          <BrowserRouter>
            <ScrollToTop />
            <AppRoutes />
          </BrowserRouter>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>

    <Analytics />
  </>
);

export default App;

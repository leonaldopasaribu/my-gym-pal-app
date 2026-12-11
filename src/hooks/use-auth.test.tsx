import { act, render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { AuthProvider, useAuth } from './use-auth';

type AuthListener = (event: AuthChangeEvent, session: Session | null) => void;

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signOut: vi.fn(),
  listener: null as AuthListener | null,
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getSession: authMocks.getSession,
      onAuthStateChange: authMocks.onAuthStateChange,
      signOut: authMocks.signOut,
    },
  },
}));

function makeSession(accessToken: string, userId = 'user-1'): Session {
  return {
    access_token: accessToken,
    refresh_token: 'refresh-token',
    expires_in: 3600,
    token_type: 'bearer',
    user: {
      id: userId,
      email: 'athlete@example.com',
      app_metadata: {},
      user_metadata: {},
      aud: 'authenticated',
      created_at: '2026-01-01T00:00:00Z',
    },
  };
}

describe('AuthProvider', () => {
  beforeEach(() => {
    authMocks.listener = null;
    authMocks.getSession.mockReset();
    authMocks.onAuthStateChange.mockReset();
    authMocks.signOut.mockReset();

    authMocks.onAuthStateChange.mockImplementation((cb: AuthListener) => {
      authMocks.listener = cb;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });
  });

  it('should keep the same user reference when auth re-emits an identical session on tab focus', async () => {
    const initialSession = makeSession('token-1');
    authMocks.getSession.mockResolvedValue({
      data: { session: initialSession },
    });
    const observedUsers: unknown[] = [];

    function Consumer() {
      const { user, isLoading } = useAuth();
      if (!isLoading) observedUsers.push(user);
      return null;
    }

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(observedUsers).toHaveLength(1);
    });

    act(() => {
      authMocks.listener?.('SIGNED_IN', makeSession('token-1'));
    });

    expect(observedUsers).toHaveLength(1);
    expect(observedUsers[0]).toBe(initialSession.user);
  });

  it('should update session when access token refreshes or user signs out', async () => {
    const initialSession = makeSession('token-1');
    authMocks.getSession.mockResolvedValue({
      data: { session: initialSession },
    });
    const observedTokens: (string | null)[] = [];

    function Consumer() {
      const { session, isLoading } = useAuth();
      if (!isLoading) observedTokens.push(session?.access_token ?? null);
      return null;
    }

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(observedTokens).toEqual(['token-1']);
    });

    act(() => {
      authMocks.listener?.('TOKEN_REFRESHED', makeSession('token-2'));
    });

    act(() => {
      authMocks.listener?.('SIGNED_OUT', null);
    });

    expect(observedTokens).toEqual(['token-1', 'token-2', null]);
  });
});

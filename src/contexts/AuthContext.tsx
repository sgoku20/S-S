import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { LogIn, X } from 'lucide-react';
import { auth, logOut, signInWithGoogle } from '../lib/firebase';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  signIn: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  /** Opens a clean sign-in modal and resolves true if the visitor completes sign-in. */
  ensureSignedIn: (reason?: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [promptReason, setPromptReason] = useState<string | null>(null);
  const [pendingResolve, setPendingResolve] = useState<((ok: boolean) => void) | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const closePrompt = useCallback(
    (result: boolean) => {
      setPromptReason(null);
      setAuthError(null);
      if (pendingResolve) {
        pendingResolve(result);
        setPendingResolve(null);
      }
    },
    [pendingResolve],
  );

  const signIn = useCallback(async (): Promise<User | null> => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const cred = await signInWithGoogle();
      setUser(cred.user);
      return cred.user;
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return null;
      }
      setAuthError('Could not complete Google sign-in. Please allow popups and try again.');
      return null;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await logOut();
    setUser(null);
  }, []);

  const ensureSignedIn = useCallback(
    async (reason?: string): Promise<boolean> => {
      await auth.authStateReady();
      if (auth.currentUser) return true;
      return new Promise<boolean>((resolve) => {
        setAuthError(null);
        setPromptReason(
          reason ?? 'Sign in with Google so your changes save permanently for every visitor.',
        );
        setPendingResolve(() => resolve);
      });
    },
    [],
  );

  const handleModalSignIn = async () => {
    const signedInUser = await signIn();
    if (signedInUser) {
      closePrompt(true);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        signingIn,
        authError,
        signIn,
        signOutUser,
        ensureSignedIn,
      }}
    >
      {children}

      {promptReason !== null && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-prompt-title"
          onClick={() => closePrompt(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-surface border border-line shadow-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 id="auth-prompt-title" className="text-xl font-semibold text-ink">
                  Sign in to save changes
                </h2>
                <p className="text-sm text-muted mt-1.5 leading-relaxed">{promptReason}</p>
              </div>
              <button
                type="button"
                onClick={() => closePrompt(false)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-ink hover:bg-wash-sky transition-colors shrink-0"
                aria-label="Close sign-in prompt"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {authError && (
              <p className="text-xs text-coral bg-coral-soft border border-coral/25 rounded-lg px-3 py-2 mb-4">
                {authError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => closePrompt(false)}
                className="px-4 py-2 text-sm font-medium text-muted hover:text-ink rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleModalSignIn}
                disabled={signingIn}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-coral hover:bg-coral-hover rounded-lg transition-colors disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" />
                {signingIn ? 'Signing in...' : 'Continue with Google'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

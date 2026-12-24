import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ExternalLink, LogIn, X } from 'lucide-react';
import { auth, logOut, signInWithGoogle } from '../lib/firebase';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  signIn: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  /** Opens the sign-in modal immediately (useful for header/menu buttons). */
  openSignInModal: (reason?: string) => void;
  /** Opens the sign-in modal if signed out and resolves true once signed in. */
  ensureSignedIn: (reason?: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatAuthError(err: unknown): string | null {
  const code = (err as { code?: string })?.code ?? '';
  const message = (err as { message?: string })?.message ?? '';

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return null;
  }

  switch (code) {
    case 'auth/popup-blocked':
      return 'The sign-in popup was blocked by your browser. Allow popups for this site or open the app in a new tab and try again (auth/popup-blocked).';
    case 'auth/unauthorized-domain':
      return `This site domain (${window.location.hostname}) is not authorized in Firebase Authentication yet. Add it under Authentication → Settings → Authorized domains (auth/unauthorized-domain).`;
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is not enabled for this Firebase project yet. Enable Google under Authentication → Sign-in method in Firebase Console (auth/operation-not-allowed).';
    case 'auth/network-request-failed':
      return 'Network error while reaching Google Sign-In. Check your connection or try opening the app in a new tab (auth/network-request-failed).';
    case 'auth/web-storage-unsupported':
      return 'Your browser is blocking storage/cookies needed for sign-in (common in embedded previews or private mode). Open the app in a new tab and try again (auth/web-storage-unsupported).';
    case 'auth/internal-error':
      return 'Google Sign-In encountered an internal browser error. Please open the app in a new tab and try again (auth/internal-error).';
    default: {
      const detail = code || message || 'unknown error';
      return `Could not complete Google Sign-In (${detail}). Please allow popups or open the app in a new tab and try again.`;
    }
  }
}

function checkInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [promptReason, setPromptReason] = useState<string | null>(null);
  const pendingResolveRef = useRef<((ok: boolean) => void) | null>(null);
  const inIframe = checkInIframe();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const closePrompt = useCallback((result: boolean) => {
    setPromptReason(null);
    setAuthError(null);
    const resolve = pendingResolveRef.current;
    pendingResolveRef.current = null;
    if (resolve) resolve(result);
  }, []);

  const signIn = useCallback(async (): Promise<User | null> => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const cred = await signInWithGoogle();
      setUser(cred.user);
      return cred.user;
    } catch (err) {
      console.error('Firebase Google Sign-In error:', err);
      const formatted = formatAuthError(err);
      if (formatted) {
        setAuthError(formatted);
        setPromptReason((prev) =>
          prev ?? 'Sign in with Google so your changes save permanently for every visitor.',
        );
      }
      return null;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await logOut();
    setUser(null);
  }, []);

  const openSignInModal = useCallback((reason?: string) => {
    setAuthError(null);
    setPromptReason(
      reason ?? 'Sign in with Google so your changes save permanently for every visitor.',
    );
  }, []);

  const ensureSignedIn = useCallback(async (reason?: string): Promise<boolean> => {
    await auth.authStateReady();
    if (auth.currentUser) return true;
    return new Promise<boolean>((resolve) => {
      setAuthError(null);
      pendingResolveRef.current = resolve;
      setPromptReason(
        reason ?? 'Sign in with Google so your changes save permanently for every visitor.',
      );
    });
  }, []);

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
        openSignInModal,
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
              <div
                role="alert"
                className="text-xs text-coral bg-coral-soft border border-coral/25 rounded-lg px-3 py-2.5 mb-4 leading-relaxed break-words"
              >
                {authError}
              </div>
            )}

            {(inIframe || authError) && (
              <div className="mb-4 rounded-lg bg-wash-sky border border-line px-3 py-2.5 flex items-center justify-between gap-3 text-xs text-muted">
                <span>
                  {inIframe
                    ? 'If the preview window blocks Google popups, open the site in its own tab.'
                    : 'Having trouble signing in inside this window?'}
                </span>
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-coral hover:underline whitespace-nowrap shrink-0"
                >
                  Open tab
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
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

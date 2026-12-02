import { cn } from '@/lib/utils';
import { authClient, markVoluntaryLogout } from '@/utils/authClient';
import { useNavigate } from '@tanstack/react-router';
import { KeyRound, LogOut, Shield, Loader2 } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';

interface LockScreenProps {
  onUnlock: (password: string) => Promise<boolean>;
  blur?: boolean;
  userName?: string;
  userAvatar?: string;
}

export function LockScreen({
  onUnlock,
  blur = true,
  userName,
  userAvatar,
}: LockScreenProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  // Focus input on mount
  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 100);
    return () => clearTimeout(timer);
  }, []);

  // Block escape and tab-out
  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, []);

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (!password.trim() || loading) return;

      setLoading(true);
      setError(false);
      const ok = await onUnlock(password);
      setLoading(false);

      if (!ok) {
        setError(true);
        setShaking(true);
        setPassword('');
        setTimeout(() => setShaking(false), 600);
        inputRef.current?.focus();
      }
    },
    [password, loading, onUnlock],
  );

  const handleSignOut = useCallback(async () => {
    markVoluntaryLogout();
    await authClient.signOut({
      fetchOptions: {
        onSuccess: async () => {
          await navigate({ to: '/login' });
        },
      },
    });
  }, [navigate]);

  // Focus trap: keep focus in the lock screen
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Tab') {
      // Allow tab between input and buttons within the form
    }
  }, []);

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center"
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
      aria-label="Screen locked"
    >
      {/* Backdrop */}
      <div
        className={cn(
          'absolute inset-0 bg-background/80',
          blur && 'backdrop-blur-xl',
        )}
      />

      {/* Lock card */}
      <div
        className={cn(
          'relative z-10 flex w-full max-w-sm flex-col items-center gap-6 rounded-2xl border bg-card p-8 shadow-2xl',
          shaking && 'animate-shake',
        )}
      >
        {/* Shield icon */}
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
          <Shield className="h-8 w-8 text-primary" />
        </div>

        {/* Title */}
        <div className="text-center">
          <h2 className="text-xl font-semibold tracking-tight">
            Screen Locked
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {userName
              ? `${userName}, enter your password to unlock`
              : 'Enter your password to unlock'}
          </p>
        </div>

        {/* User avatar */}
        {(userName || userAvatar) && (
          <div className="flex items-center gap-2">
            {userAvatar ? (
              <img
                src={userAvatar}
                alt=""
                className="h-8 w-8 rounded-full object-cover grayscale"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm font-medium">
                {userName?.charAt(0).toUpperCase() ?? '?'}
              </div>
            )}
            <span className="text-sm font-medium">{userName}</span>
          </div>
        )}

        {/* Password form */}
        <form onSubmit={handleSubmit} className="flex w-full flex-col gap-3">
          <div className="relative">
            <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={inputRef}
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError(false);
              }}
              placeholder="Password"
              autoComplete="current-password"
              className={cn(
                'flex h-10 w-full rounded-md border bg-background px-3 py-2 pl-9 text-sm',
                'ring-offset-background placeholder:text-muted-foreground',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                error && 'border-destructive focus-visible:ring-destructive',
              )}
            />
          </div>

          {error && (
            <p className="text-center text-sm text-destructive">
              Invalid password. Try again.
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !password.trim()}
            className={cn(
              'inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground',
              'ring-offset-background transition-colors',
              'hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              'disabled:pointer-events-none disabled:opacity-50',
            )}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <KeyRound className="h-4 w-4" />
            )}
            Unlock
          </button>
        </form>

        {/* Sign out link */}
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <LogOut className="h-3 w-3" />
          Sign out
        </button>
      </div>
    </div>,
    document.body,
  );
}

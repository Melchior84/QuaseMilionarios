import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { api, extractErrorMessage } from '../services/api';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              type?: 'standard' | 'icon';
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              width?: number;
              locale?: string;
            },
          ) => void;
        };
      };
    };
  }
}

let cachedClientIdPromise: Promise<string | null> | null = null;
let gsiScriptPromise: Promise<void> | null = null;

function getGoogleClientId(): Promise<string | null> {
  if (!cachedClientIdPromise) {
    cachedClientIdPromise = api
      .get<{ googleClientId: string | null }>('/auth/config')
      .then((res) => res.data.googleClientId)
      .catch(() => null);
  }
  return cachedClientIdPromise;
}

function loadGsiScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gsiScriptPromise) {
    gsiScriptPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src="https://accounts.google.com/gsi/client"]',
      );
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener(
          'error',
          () => reject(new Error('Falha ao carregar o serviço do Google.')),
          { once: true },
        );
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () =>
        reject(new Error('Falha ao carregar o serviço do Google.'));
      document.head.appendChild(script);
    });
  }
  return gsiScriptPromise;
}

interface GoogleButtonProps {
  text?: 'signin_with' | 'signup_with' | 'continue_with';
  onSuccess: () => void;
  onError: (message: string) => void;
}

export function GoogleButton({
  text = 'continue_with',
  onSuccess,
  onError,
}: GoogleButtonProps) {
  const { loginWithGoogle } = useAuth();
  const { theme } = useTheme();
  const [clientId, setClientId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const callbacksRef = useRef({ loginWithGoogle, onSuccess, onError });
  callbacksRef.current = { loginWithGoogle, onSuccess, onError };

  useEffect(() => {
    let active = true;
    getGoogleClientId().then((id) => {
      if (active) setClientId(id);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!clientId || !containerRef.current) return;
    let cancelled = false;

    loadGsiScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.google?.accounts?.id) {
          return;
        }

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            if (!response.credential) return;
            setLoading(true);
            try {
              await callbacksRef.current.loginWithGoogle(response.credential);
              callbacksRef.current.onSuccess();
            } catch (err) {
              callbacksRef.current.onError(
                extractErrorMessage(
                  err,
                  'Não foi possível entrar com o Google.',
                ),
              );
            } finally {
              setLoading(false);
            }
          },
        });

        containerRef.current.innerHTML = '';
        const width = Math.min(
          Math.max(containerRef.current.offsetWidth || 320, 220),
          400,
        );
        window.google.accounts.id.renderButton(containerRef.current, {
          type: 'standard',
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          text,
          shape: 'rectangular',
          width,
          locale: 'pt-BR',
        });
      })
      .catch(() => {
        // Falha silenciosa caso o script do Google esteja bloqueado na rede
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, text, theme]);

  if (!clientId) return null;

  return (
    <div className="mt-5 space-y-3">
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
        <span className="mx-3 flex-shrink text-xs font-medium text-slate-400 dark:text-slate-500">
          ou
        </span>
        <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
      </div>
      <div
        className={`flex justify-center transition-opacity ${
          loading ? 'pointer-events-none opacity-60' : ''
        }`}
      >
        <div ref={containerRef} className="flex w-full justify-center" />
      </div>
      {loading && (
        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          Autenticando com o Google...
        </p>
      )}
    </div>
  );
}

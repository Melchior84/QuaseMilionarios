import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clover, Loader2, XCircle } from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../contexts/AuthContext';
import { extractErrorMessage } from '../services/api';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { verifyEmail } = useAuth();
  const token = searchParams.get('token') || '';

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(
    'loading',
  );
  const [message, setMessage] = useState('');
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    if (!token.trim()) {
      setStatus('error');
      setMessage('Link de confirmação inválido ou incompleto.');
      return;
    }

    verifyEmail(token)
      .then((res) => {
        setStatus('success');
        setMessage(res.message || 'E-mail confirmado com sucesso!');
        setTimeout(() => {
          navigate('/', { replace: true });
        }, 1800);
      })
      .catch((err) => {
        setStatus('error');
        setMessage(
          extractErrorMessage(
            err,
            'Link de confirmação inválido ou expirado. Solicite um novo link na tela de login.',
          ),
        );
      });
  }, [token, verifyEmail, navigate]);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-xl shadow-brand-500/25 dark:from-brand-400 dark:to-brand-600 dark:text-slate-950">
          <Clover className="h-8 w-8 stroke-[2.4]" />
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-2xl">
          {status === 'loading' && (
            <div className="space-y-3">
              <Loader2 className="mx-auto h-10 w-10 animate-spin text-brand-600 dark:text-brand-400" />
              <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                Confirmando seu e-mail...
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Aguarde um instante enquanto validamos seu link de confirmação.
              </p>
            </div>
          )}

          {status === 'success' && (
            <div className="space-y-3">
              <CheckCircle2 className="mx-auto h-11 w-11 text-brand-600 dark:text-brand-400" />
              <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                E-mail confirmado!
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {message}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Redirecionando para o Quase Milionários...
              </p>
            </div>
          )}

          {status === 'error' && (
            <div className="space-y-4">
              <XCircle className="mx-auto h-11 w-11 text-rose-500" />
              <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                Não foi possível confirmar
              </h1>
              <p className="text-sm text-rose-600 dark:text-rose-300">
                {message}
              </p>
              <Link
                to="/"
                className="inline-flex w-full items-center justify-center rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
              >
                Voltar para a tela de login
              </Link>
            </div>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Desenvolvido por{' '}
          <span className="font-semibold text-brand-600 dark:text-brand-400">
            Studios Melk
          </span>
        </p>
      </div>
    </div>
  );
}

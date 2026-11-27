import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { api } from '../services/api';
import { AppUser, ThemePreference } from '../types';
import { useAuth } from './AuthContext';

export type ThemeMode = 'dark' | 'light';

interface ThemeContextValue {
  theme: ThemeMode;
  saving: boolean;
  toggleTheme: () => Promise<void>;
  setTheme: (next: ThemeMode) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyDomTheme(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  try {
    localStorage.setItem('qm_theme', mode);
  } catch {
    // ignore storage errors
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { user, setUser } = useAuth();
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('qm_theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [saving, setSaving] = useState(false);

  // Aplica a classe no DOM sempre que o estado mudar
  useEffect(() => {
    applyDomTheme(theme);
  }, [theme]);

  // Sincroniza com a preferência salva no banco quando o usuário loga
  useEffect(() => {
    if (user?.themePreference) {
      const userMode: ThemeMode =
        user.themePreference === 'LIGHT' ? 'light' : 'dark';
      setThemeState(userMode);
      applyDomTheme(userMode);
    }
  }, [user?.id, user?.themePreference]);

  const setTheme = useCallback(
    async (next: ThemeMode) => {
      setThemeState(next);
      applyDomTheme(next);

      if (user) {
        setSaving(true);
        try {
          const pref: ThemePreference = next === 'light' ? 'LIGHT' : 'DARK';
          const { data } = await api.patch<AppUser>('/auth/preferences', {
            themePreference: pref,
          });
          setUser(data);
        } catch {
          // Mantém preferência aplicada localmente mesmo se offline
        } finally {
          setSaving(false);
        }
      }
    },
    [user, setUser],
  );

  const toggleTheme = useCallback(async () => {
    await setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, saving, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme deve ser usado dentro de ThemeProvider');
  }
  return ctx;
}

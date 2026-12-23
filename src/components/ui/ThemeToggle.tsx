'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Tooltip } from './Tooltip';

export function ThemeToggle({ brandAccent = 'navy' }: { brandAccent?: string }) {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const saved = (localStorage.getItem('phpayroll-theme') as 'light' | 'dark') || 'light';
    setTheme(saved);
    document.documentElement.setAttribute('data-theme', saved);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', brandAccent);
  }, [brandAccent]);

  function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    localStorage.setItem('phpayroll-theme', next);
    document.documentElement.setAttribute('data-theme', next);
  }

  return (
    <Tooltip label={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle Theme"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-card text-ink transition hover:opacity-80"
      >
        {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      </button>
    </Tooltip>
  );
}

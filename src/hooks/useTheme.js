import { useEffect, useState } from 'react';

function getInitialTheme() {
  const stored = localStorage.getItem('ramayana-atlas-theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function useTheme() {
  const [theme, setTheme] = useState(getInitialTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('ramayana-atlas-theme', theme);
  }, [theme]);
  return { theme, setTheme, toggleTheme: () => setTheme((value) => value === 'light' ? 'dark' : 'light') };
}
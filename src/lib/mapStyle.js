const DEFAULT_MAP_STYLES = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
};

export function createMapStyle(theme) {
  const mode = theme === 'dark' ? 'dark' : 'light';
  const lightOverride = import.meta.env.VITE_MAP_STYLE_URL_LIGHT?.trim();
  const darkOverride = import.meta.env.VITE_MAP_STYLE_URL_DARK?.trim();
  const legacyDarkOverride = import.meta.env.VITE_MAP_STYLE_URL?.trim();

  if (mode === 'light') return lightOverride || DEFAULT_MAP_STYLES.light;
  return darkOverride || legacyDarkOverride || DEFAULT_MAP_STYLES.dark;
}

export const initialCamera = { center: [79.5, 19.3], zoom: 4.45, pitch: 32, bearing: -7 };

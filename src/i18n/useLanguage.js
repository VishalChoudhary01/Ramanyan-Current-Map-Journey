import { useCallback, useEffect, useMemo, useState } from 'react';
import { hindiChapters, hindiLocations } from './hindiContent.js';
import { getMessage } from './messages.js';

const STORAGE_KEY = 'ramayana-atlas-language';

function getInitialLanguage() {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'hi') return saved;
  } catch {
    // Continue with the browser language when storage is unavailable.
  }
  return window.navigator.language?.toLowerCase().startsWith('hi') ? 'hi' : 'en';
}

export function useLanguage() {
  const [language, setLanguage] = useState(getInitialLanguage);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dataset.language = language;
    document.title = language === 'hi' ? 'रामायण यात्रा मानचित्र' : 'Ramayana Journey Map';
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Language selection still works for this visit if storage is blocked.
    }
  }, [language]);

  const t = useCallback((key) => getMessage(language, key), [language]);

  return { language, setLanguage, t };
}

const simpleEnglishStatus = {
  'Traditional identification': 'Traditionally linked to this place',
  'Approximate region': 'Approximate area',
  'Disputed / broad identification': 'The exact place is uncertain',
  'Traditional identification / uncertain site': 'Traditional link; exact place is uncertain',
  'Disputed identification': 'The exact place is uncertain',
  'Traditional / debated identification': 'Traditional link; exact place is debated',
  'Traditional association': 'Traditionally linked to this place',
  'Geographical feature; epic association is traditional': 'Real geographical feature; its Ramayana link comes from tradition',
  'Unresolved identification': 'The exact place is not known',
  'Epic aerial route — schematic': 'Story route shown approximately',
};

export function localizeLocation(location, language) {
  const translation = language === 'hi' ? hindiLocations[location.id] : null;
  return {
    ...location,
    ...(translation || {}),
    status: translation?.status || simpleEnglishStatus[location.status] || location.status,
    originalName: location.name,
    originalRegion: location.region,
    markerActiveLabel: language === 'hi' ? 'वर्तमान स्थान' : 'CURRENT PLACE',
    searchText: [
      location.name,
      location.presentDayName,
      location.region,
      location.stageName,
      location.kanda,
      translation?.name,
      translation?.presentDayName,
      translation?.region,
      translation?.stageName,
      translation?.kanda,
    ].filter(Boolean).join(' '),
  };
}

export function localizeChapters(chapters, language) {
  if (language !== 'hi') return chapters;
  return chapters.map((chapter) => ({
    ...chapter,
    ...(hindiChapters[chapter.id] || {}),
  }));
}

export function useLocalizedContent(locations, chapters, language) {
  return useMemo(() => ({
    locations: locations.map((location) => localizeLocation(location, language)),
    chapters: localizeChapters(chapters, language),
  }), [locations, chapters, language]);
}

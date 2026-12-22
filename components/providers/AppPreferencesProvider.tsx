'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
} from 'react';
import { TRANSLATIONS } from '@/lib/i18n/translations';
import { playAppSound, type SoundCue } from '@/lib/sound/engine';
import type { LanguageCode } from '@/types/database';

interface AppPreferencesState {
  lang: LanguageCode;
  t: (typeof TRANSLATIONS)['bn'] | (typeof TRANSLATIONS)['en'];
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  reducedMotion: boolean;
  setLang: (lang: LanguageCode) => void;
  toggleLang: () => void;
  setSoundEnabled: (enabled: boolean) => void;
  setVibrationEnabled: (enabled: boolean) => void;
  setReducedMotion: (enabled: boolean) => void;
  triggerSound: (cue: SoundCue) => void;
}

const PreferencesContext = createContext<AppPreferencesState | null>(null);

const STORAGE_KEY = 'bzb_v5_preferences';

interface StoredPrefs {
  lang: LanguageCode;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  reducedMotion: boolean;
}

const SERVER_DEFAULT_PREFS: StoredPrefs = Object.freeze({
  lang: 'bn',
  soundEnabled: true,
  vibrationEnabled: true,
  reducedMotion: false,
});

let cachedRawJson: string | null = null;
let cachedParsedPrefs: StoredPrefs = SERVER_DEFAULT_PREFS;
const listeners = new Set<() => void>();

function subscribePrefs(callback: () => void) {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) callback();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

function getClientPrefsSnapshot(): StoredPrefs {
  if (typeof window === 'undefined') return SERVER_DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRawJson && raw !== null) {
      return cachedParsedPrefs;
    }
    cachedRawJson = raw;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredPrefs>;
      cachedParsedPrefs = {
        lang: parsed.lang === 'bn' || parsed.lang === 'en' ? parsed.lang : 'bn',
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
        vibrationEnabled:
          typeof parsed.vibrationEnabled === 'boolean' ? parsed.vibrationEnabled : true,
        reducedMotion: typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : false,
      };
      return cachedParsedPrefs;
    }
  } catch {
    // Ignore storage read errors
  }
  cachedParsedPrefs = SERVER_DEFAULT_PREFS;
  return cachedParsedPrefs;
}

function getServerPrefsSnapshot(): StoredPrefs {
  return SERVER_DEFAULT_PREFS;
}

function writeClientPrefs(next: StoredPrefs) {
  try {
    const raw = JSON.stringify(next);
    cachedRawJson = raw;
    cachedParsedPrefs = next;
    localStorage.setItem(STORAGE_KEY, raw);
  } catch {
    // Ignore storage quota errors
  }
  listeners.forEach((fn) => fn());
}

/**
 * Hydration-safe Preferences Provider using React 19 `useSyncExternalStore`.
 * Server render and initial client hydration both strictly receive `SERVER_DEFAULT_PREFS`,
 * eliminating React Error #418 hydration mismatches while syncing `localStorage` seamlessly.
 */
export function AppPreferencesProvider({ children }: { children: React.ReactNode }) {
  const prefs = useSyncExternalStore(
    subscribePrefs,
    getClientPrefsSnapshot,
    getServerPrefsSnapshot
  );

  const setLang = useCallback((nextLang: LanguageCode) => {
    const curr = getClientPrefsSnapshot();
    writeClientPrefs({ ...curr, lang: nextLang });
  }, []);

  const toggleLang = useCallback(() => {
    const curr = getClientPrefsSnapshot();
    writeClientPrefs({ ...curr, lang: curr.lang === 'bn' ? 'en' : 'bn' });
  }, []);

  const setSoundEnabled = useCallback((enabled: boolean) => {
    const curr = getClientPrefsSnapshot();
    writeClientPrefs({ ...curr, soundEnabled: enabled });
  }, []);

  const setVibrationEnabled = useCallback((enabled: boolean) => {
    const curr = getClientPrefsSnapshot();
    writeClientPrefs({ ...curr, vibrationEnabled: enabled });
  }, []);

  const setReducedMotion = useCallback((enabled: boolean) => {
    const curr = getClientPrefsSnapshot();
    writeClientPrefs({ ...curr, reducedMotion: enabled });
  }, []);

  const triggerSound = useCallback((cue: SoundCue) => {
    const curr = getClientPrefsSnapshot();
    playAppSound(cue, {
      soundEnabled: curr.soundEnabled,
      vibrationEnabled: curr.vibrationEnabled,
    });
  }, []);

  return (
    <PreferencesContext.Provider
      value={{
        lang: prefs.lang,
        t: TRANSLATIONS[prefs.lang],
        soundEnabled: prefs.soundEnabled,
        vibrationEnabled: prefs.vibrationEnabled,
        reducedMotion: prefs.reducedMotion,
        setLang,
        toggleLang,
        setSoundEnabled,
        setVibrationEnabled,
        setReducedMotion,
        triggerSound,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function useAppPreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('useAppPreferences must be used within AppPreferencesProvider');
  }
  return ctx;
}

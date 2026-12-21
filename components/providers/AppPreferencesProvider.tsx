'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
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

function readInitialPreferences(): StoredPrefs {
  const fallback: StoredPrefs = {
    lang: 'bn',
    soundEnabled: true,
    vibrationEnabled: true,
    reducedMotion: false,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<StoredPrefs>;
      return {
        lang: parsed.lang === 'bn' || parsed.lang === 'en' ? parsed.lang : 'bn',
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
        vibrationEnabled:
          typeof parsed.vibrationEnabled === 'boolean' ? parsed.vibrationEnabled : true,
        reducedMotion: typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : false,
      };
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return { ...fallback, reducedMotion: true };
    }
  } catch {
    // Ignore storage read errors
  }
  return fallback;
}

export function AppPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<StoredPrefs>(readInitialPreferences);

  const updatePrefs = useCallback((patch: Partial<StoredPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage write quota errors
      }
      return next;
    });
  }, []);

  const setLang = useCallback(
    (nextLang: LanguageCode) => {
      updatePrefs({ lang: nextLang });
    },
    [updatePrefs]
  );

  const toggleLang = useCallback(() => {
    updatePrefs({ lang: prefs.lang === 'bn' ? 'en' : 'bn' });
  }, [prefs.lang, updatePrefs]);

  const setSoundEnabled = useCallback(
    (enabled: boolean) => {
      updatePrefs({ soundEnabled: enabled });
    },
    [updatePrefs]
  );

  const setVibrationEnabled = useCallback(
    (enabled: boolean) => {
      updatePrefs({ vibrationEnabled: enabled });
    },
    [updatePrefs]
  );

  const setReducedMotion = useCallback(
    (enabled: boolean) => {
      updatePrefs({ reducedMotion: enabled });
    },
    [updatePrefs]
  );

  const triggerSound = useCallback(
    (cue: SoundCue) => {
      playAppSound(cue, {
        soundEnabled: prefs.soundEnabled,
        vibrationEnabled: prefs.vibrationEnabled,
      });
    },
    [prefs.soundEnabled, prefs.vibrationEnabled]
  );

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

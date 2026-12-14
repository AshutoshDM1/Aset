'use client';

import { useState, useEffect, useTransition, useCallback } from 'react';
import {
  GOOGLE_FONTS,
  loadGoogleFont,
  applyGlobalFont,
  FONT_STORAGE_KEYS,
  type FontCategory,
} from './FontData';

export interface UseFontChangerOptions {
  defaultFont?: string;
  defaultPreviewText?: string;
}

export function useFontChanger(options: UseFontChangerOptions = {}) {
  const {
    defaultFont = 'Inter',
    defaultPreviewText = 'The quick brown fox jumps over the lazy dog.',
  } = options;

  const [isOpen, setIsOpen] = useState(false);
  const [selectedFont, setSelectedFont] = useState(defaultFont);
  const [isGlobalEnabled, setIsGlobalEnabled] = useState(false);
  const [isNavEnabled, setIsNavEnabled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<FontCategory>('All');
  const [customText, setCustomText] = useState(defaultPreviewText);
  const [isPending, startTransition] = useTransition();

  // Load saved preferences on mount
  useEffect(() => {
    try {
      const savedFont =
        localStorage.getItem(FONT_STORAGE_KEYS.selectedFont) ||
        localStorage.getItem(FONT_STORAGE_KEYS.legacySelectedFont);
      const isGlobal =
        (localStorage.getItem(FONT_STORAGE_KEYS.globalEnabled) ||
          localStorage.getItem(FONT_STORAGE_KEYS.legacyGlobalEnabled)) ===
        'true';
      const isNav =
        (localStorage.getItem(FONT_STORAGE_KEYS.navEnabled) ||
          localStorage.getItem(FONT_STORAGE_KEYS.legacyNavEnabled)) === 'true';

      if (savedFont) {
        setSelectedFont(savedFont);
        loadGoogleFont(savedFont);
      }
      setIsGlobalEnabled(isGlobal);
      setIsNavEnabled(isNav);
    } catch (e) {
      console.warn('[FontChanger] LocalStorage unavailable:', e);
    }
  }, []);

  // Preload font stylesheet whenever selection changes
  useEffect(() => {
    loadGoogleFont(selectedFont);
  }, [selectedFont]);

  const selectAndApplyFont = useCallback(
    (nextFont: string, makeGlobal?: boolean) => {
      setSelectedFont(nextFont);
      loadGoogleFont(nextFont);
      const applyGlobal =
        makeGlobal !== undefined ? makeGlobal : isGlobalEnabled;
      if (applyGlobal) {
        applyGlobalFont(nextFont, true);
        if (!isGlobalEnabled && makeGlobal) {
          setIsGlobalEnabled(true);
          try {
            localStorage.setItem(FONT_STORAGE_KEYS.globalEnabled, 'true');
          } catch (e) {
            console.warn('[FontChanger] Failed to persist globalEnabled:', e);
          }
        }
      }
      try {
        localStorage.setItem(FONT_STORAGE_KEYS.selectedFont, nextFont);
      } catch (e) {
        console.warn('[FontChanger] Failed to persist font:', e);
      }
    },
    [isGlobalEnabled],
  );

  const setGlobalEnabledWithEffect = useCallback(
    (enabled: boolean | ((prev: boolean) => boolean)) => {
      setIsGlobalEnabled((prev) => {
        const next = typeof enabled === 'function' ? enabled(prev) : enabled;
        applyGlobalFont(selectedFont, next);
        try {
          localStorage.setItem(FONT_STORAGE_KEYS.globalEnabled, String(next));
        } catch (e) {
          console.warn('[FontChanger] Failed to persist globalEnabled:', e);
        }
        return next;
      });
    },
    [selectedFont],
  );

  const setNavEnabledWithEffect = useCallback(
    (enabled: boolean | ((prev: boolean) => boolean)) => {
      setIsNavEnabled((prev) => {
        const next = typeof enabled === 'function' ? enabled(prev) : enabled;
        try {
          localStorage.setItem(FONT_STORAGE_KEYS.navEnabled, String(next));
        } catch (e) {
          console.warn('[FontChanger] Failed to persist navEnabled:', e);
        }
        return next;
      });
    },
    [],
  );

  const prevFont = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      const currentIndex = GOOGLE_FONTS.findIndex(
        (f) => f.name === selectedFont,
      );
      const prevIndex =
        (currentIndex - 1 + GOOGLE_FONTS.length) % GOOGLE_FONTS.length;
      selectAndApplyFont(GOOGLE_FONTS[prevIndex].name, true);
    },
    [selectedFont, selectAndApplyFont],
  );

  const nextFont = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      const currentIndex = GOOGLE_FONTS.findIndex(
        (f) => f.name === selectedFont,
      );
      const nextIndex = (currentIndex + 1) % GOOGLE_FONTS.length;
      selectAndApplyFont(GOOGLE_FONTS[nextIndex].name, true);
    },
    [selectedFont, selectAndApplyFont],
  );

  // Keyboard arrow navigation when arrow mode is enabled (works even with closed dialog)
  useEffect(() => {
    if (!isNavEnabled || isOpen) return;

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isTyping =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        activeEl?.getAttribute('contenteditable') === 'true';

      if (isTyping) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevFont();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        nextFont();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isNavEnabled, isOpen, prevFont, nextFont]);

  const saveSettings = useCallback(() => {
    startTransition(() => {
      try {
        localStorage.setItem(FONT_STORAGE_KEYS.selectedFont, selectedFont);
        localStorage.setItem(
          FONT_STORAGE_KEYS.globalEnabled,
          String(isGlobalEnabled),
        );
        localStorage.setItem(
          FONT_STORAGE_KEYS.navEnabled,
          String(isNavEnabled),
        );
        applyGlobalFont(selectedFont, isGlobalEnabled);
        setIsOpen(false);
      } catch (e) {
        console.error('[FontChanger] Failed to save font settings:', e);
      }
    });
  }, [selectedFont, isGlobalEnabled, isNavEnabled]);

  const resetSettings = useCallback(() => {
    startTransition(() => {
      try {
        localStorage.removeItem(FONT_STORAGE_KEYS.selectedFont);
        localStorage.removeItem(FONT_STORAGE_KEYS.legacySelectedFont);
        localStorage.removeItem(FONT_STORAGE_KEYS.globalEnabled);
        localStorage.removeItem(FONT_STORAGE_KEYS.legacyGlobalEnabled);
        localStorage.removeItem(FONT_STORAGE_KEYS.navEnabled);
        localStorage.removeItem(FONT_STORAGE_KEYS.legacyNavEnabled);
        setSelectedFont(defaultFont);
        setIsGlobalEnabled(false);
        setIsNavEnabled(false);
        applyGlobalFont(defaultFont, false);
        setIsOpen(false);
      } catch (e) {
        console.error('[FontChanger] Failed to reset font settings:', e);
      }
    });
  }, [defaultFont]);

  return {
    isOpen,
    setIsOpen,
    selectedFont,
    setSelectedFont: selectAndApplyFont,
    isGlobalEnabled,
    setIsGlobalEnabled: setGlobalEnabledWithEffect,
    isNavEnabled,
    setIsNavEnabled: setNavEnabledWithEffect,
    searchQuery,
    setSearchQuery,
    activeCategory,
    setActiveCategory,
    customText,
    setCustomText,
    isPending,
    prevFont,
    nextFont,
    saveSettings,
    resetSettings,
  };
}

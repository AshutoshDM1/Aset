'use client';

import { useEffect } from 'react';
import FontChangerTrigger from './FontChangerTrigger';
import FontChangerModal from './FontChangerModal';
import { loadGoogleFont, applyGlobalFont, FONT_STORAGE_KEYS } from './FontData';
import { useFontChanger } from './useFontChanger';
import type { FontChangerProps } from './types';

/**
 * FontInitializer: Silent zero-markup component that reads from localStorage
 * on client bootstrap and injects/applies the user's preferred font.
 */
export function FontInitializer() {
  useEffect(() => {
    try {
      const savedFont =
        localStorage.getItem(FONT_STORAGE_KEYS.selectedFont) ||
        localStorage.getItem(FONT_STORAGE_KEYS.legacySelectedFont);
      const isGlobal =
        (localStorage.getItem(FONT_STORAGE_KEYS.globalEnabled) ||
          localStorage.getItem(FONT_STORAGE_KEYS.legacyGlobalEnabled)) ===
        'true';

      if (savedFont) {
        loadGoogleFont(savedFont);
        applyGlobalFont(savedFont, isGlobal);
      }
    } catch (e) {
      console.warn('[FontInitializer] Failed to initialize font:', e);
    }
  }, []);

  return null;
}

export default function FontChanger({
  className,
  defaultFont = 'Inter',
  defaultPreviewText,
  showTrigger = true,
  variant = 'fixed',
}: FontChangerProps) {
  const fontChanger = useFontChanger({
    defaultFont,
    defaultPreviewText,
  });

  return (
    <>
      {showTrigger && (
        <FontChangerTrigger
          className={className}
          variant={variant}
          onClick={() => fontChanger.setIsOpen(true)}
          isNavEnabled={fontChanger.isNavEnabled}
          selectedFont={fontChanger.selectedFont}
          onPrevFont={fontChanger.prevFont}
          onNextFont={fontChanger.nextFont}
        />
      )}
      <FontChangerModal
        isOpen={fontChanger.isOpen}
        onClose={() => fontChanger.setIsOpen(false)}
        selectedFont={fontChanger.selectedFont}
        setSelectedFont={fontChanger.setSelectedFont}
        isGlobalEnabled={fontChanger.isGlobalEnabled}
        setIsGlobalEnabled={fontChanger.setIsGlobalEnabled}
        isNavEnabled={fontChanger.isNavEnabled}
        setIsNavEnabled={fontChanger.setIsNavEnabled}
        customText={fontChanger.customText}
        setCustomText={fontChanger.setCustomText}
        searchQuery={fontChanger.searchQuery}
        setSearchQuery={fontChanger.setSearchQuery}
        activeCategory={fontChanger.activeCategory}
        setActiveCategory={fontChanger.setActiveCategory}
        onSave={fontChanger.saveSettings}
        onReset={fontChanger.resetSettings}
        isPending={fontChanger.isPending}
      />
    </>
  );
}

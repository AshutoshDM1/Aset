'use client';

import { useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Search, Check, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { GOOGLE_FONTS, CATEGORIES, loadGoogleFont } from './FontData';
import type { FontChangerModalProps } from './types';

export default function FontChangerModal({
  isOpen,
  onClose,
  selectedFont,
  setSelectedFont,
  isGlobalEnabled,
  setIsGlobalEnabled,
  isNavEnabled,
  setIsNavEnabled,
  searchQuery,
  setSearchQuery,
  activeCategory,
  setActiveCategory,
  onReset,
}: FontChangerModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filteredFonts = GOOGLE_FONTS.filter((font) => {
    const matchesSearch = font.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const matchesCategory =
      activeCategory === 'All' || font.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const handlePrevFont = () => {
    if (filteredFonts.length === 0) return;
    const idx = filteredFonts.findIndex((f) => f.name === selectedFont);
    const prevIdx = (idx - 1 + filteredFonts.length) % filteredFonts.length;
    setSelectedFont(filteredFonts[prevIdx].name);
    loadGoogleFont(filteredFonts[prevIdx].name);
  };

  const handleNextFont = () => {
    if (filteredFonts.length === 0) return;
    const idx = filteredFonts.findIndex((f) => f.name === selectedFont);
    const nextIdx = (idx + 1) % filteredFonts.length;
    setSelectedFont(filteredFonts[nextIdx].name);
    loadGoogleFont(filteredFonts[nextIdx].name);
  };

  // Close on Escape key & arrow navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      const isInputActive = document.activeElement === searchInputRef.current;
      if (!isInputActive || searchInputRef.current?.value.length === 0) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handlePrevFont();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleNextFont();
        }
      }
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
      setTimeout(() => searchInputRef.current?.focus(), 80);
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose, filteredFonts, selectedFont]);

  // Close on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 select-none">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
          />

          {/* Modal Container */}
          <motion.div
            ref={modalRef}
            initial={{ opacity: 0, scale: 0.98, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 6 }}
            transition={{ type: 'spring', damping: 12, stiffness: 120 }}
            className={cn(
              'relative z-10 w-full max-w-lg rounded-2xl border border-border/80 bg-background/95 backdrop-blur-xl shadow-2xl',
              'flex flex-col overflow-hidden text-foreground',
            )}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-border/60">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold tracking-tight text-foreground">
                  Typography
                </h2>
                <span
                  style={{ fontFamily: `"${selectedFont}", sans-serif` }}
                  className="text-xs px-2 py-0.5 rounded-full bg-muted border border-border/60 text-foreground font-medium"
                >
                  {selectedFont}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {/* Arrow navigation shortcut buttons just like ESC */}
                <div className="flex items-center gap-1 mr-0.5">
                  <button
                    type="button"
                    onClick={handlePrevFont}
                    title="Previous font (←)"
                    aria-label="Previous font"
                    className="flex items-center justify-center text-[10px] size-5 sm:w-6 sm:h-5 rounded bg-muted hover:bg-muted/80 border border-border/60 text-muted-foreground hover:text-foreground font-mono transition-colors cursor-pointer active:scale-95 select-none"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={handleNextFont}
                    title="Next font (→)"
                    aria-label="Next font"
                    className="flex items-center justify-center text-[10px] size-5 sm:w-6 sm:h-5 rounded bg-muted hover:bg-muted/80 border border-border/60 text-muted-foreground hover:text-foreground font-mono transition-colors cursor-pointer active:scale-95 select-none"
                  >
                    →
                  </button>
                </div>

                <kbd className="hidden sm:inline-block text-[10px] px-1.5 py-0.5 rounded bg-muted border border-border/60 text-muted-foreground font-mono">
                  ESC
                </kbd>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="size-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center border transition-colors cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* Spotlight Search & Category Filter */}
            <div className="p-4 pb-3 flex flex-col gap-2.5 border-b border-border/40">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Find a typeface... (Inter, Playfair, Mono...)"
                  className={cn(
                    'w-full rounded-xl pl-9 pr-8 py-2 text-sm bg-muted/50 border border-border',
                    'text-foreground placeholder:text-muted-foreground/60',
                    'focus:outline-none focus:ring-none focus:ring-none transition-all',
                  )}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-0.5">
                {CATEGORIES.map((cat) => {
                  const isActive = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={cn(
                        'relative px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                        isActive
                          ? 'text-background font-semibold'
                          : 'text-muted-foreground hover:text-foreground hover:bg-muted/40',
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="active-cat-pill"
                          transition={{
                            type: 'spring',
                            damping: 20,
                            stiffness: 350,
                          }}
                          className="absolute inset-0 rounded-lg bg-foreground -z-10"
                        />
                      )}
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Font List */}
            <div className="p-2 overflow-y-auto max-h-50 sm:max-h-80 divide-y divide-border/20 no-scrollbar">
              {filteredFonts.length > 0 ? (
                filteredFonts.map((font) => {
                  const isSelected = selectedFont === font.name;
                  return (
                    <button
                      key={font.name}
                      type="button"
                      onMouseEnter={() => loadGoogleFont(font.name)}
                      onClick={() => {
                        setSelectedFont(font.name);
                        loadGoogleFont(font.name);
                      }}
                      className={cn(
                        'w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left transition-all cursor-pointer group',
                        isSelected
                          ? 'bg-accent/80 text-foreground font-semibold'
                          : 'text-muted-foreground hover:text-foreground hover:bg-muted/40',
                      )}
                    >
                      <div className="flex flex-col gap-0.5">
                        <span
                          style={{ fontFamily: `"${font.name}", sans-serif` }}
                          className="text-sm text-foreground tracking-tight"
                        >
                          {font.name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {font.category} &middot; {font.description}
                        </span>
                      </div>

                      {isSelected && (
                        <Check className="size-4 text-foreground shrink-0 ml-2" />
                      )}
                    </button>
                  );
                })
              ) : (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  No fonts found matching &ldquo;{searchQuery}&rdquo;
                </div>
              )}
            </div>

            {/* Footer Bar: Global Toggle, Arrow Toggle & Done Action */}
            <div className="flex items-center justify-between px-4 py-3 border-t border-border/60 bg-muted/20 gap-2">
              {/* Toggles */}
              <div className="flex items-center gap-3.5 flex-wrap sm:flex-nowrap">
                {/* Apply Forcefully Switch */}
                <label className="flex items-center gap-2 cursor-pointer group select-none">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isGlobalEnabled}
                    onClick={() => setIsGlobalEnabled(!isGlobalEnabled)}
                    className={cn(
                      'relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full transition-colors cursor-pointer',
                      isGlobalEnabled
                        ? 'bg-foreground'
                        : 'bg-muted-foreground/30',
                    )}
                  >
                    <motion.span
                      animate={{ x: isGlobalEnabled ? 16 : 2 }}
                      transition={{
                        type: 'spring',
                        damping: 20,
                        stiffness: 400,
                      }}
                      className="inline-block size-3 rounded-full bg-background shadow-xs pointer-events-none"
                    />
                  </button>
                  <span className="text-xs text-muted-foreground group-hover:text-foreground transition-colors">
                    Apply forcefully
                  </span>
                </label>

                {/* Arrow Change Toggle */}
                <label className="flex items-center gap-2 cursor-pointer group select-none">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isNavEnabled}
                    onClick={() => setIsNavEnabled(!isNavEnabled)}
                    className={cn(
                      'relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full transition-colors cursor-pointer',
                      isNavEnabled ? 'bg-foreground' : 'bg-muted-foreground/30',
                    )}
                  >
                    <motion.span
                      animate={{ x: isNavEnabled ? 16 : 2 }}
                      transition={{
                        type: 'spring',
                        damping: 20,
                        stiffness: 400,
                      }}
                      className="inline-block size-3 rounded-full bg-background shadow-xs pointer-events-none"
                    />
                  </button>
                  <span className="text-xs text-muted-foreground group-hover:text-foreground transition-colors">
                    Arrow change
                  </span>
                </label>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onReset}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                >
                  <RotateCcw className="size-3" />
                  <span>Reset</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-foreground text-background hover:opacity-90 active:scale-95 transition-all cursor-pointer shadow-xs"
                >
                  Done
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

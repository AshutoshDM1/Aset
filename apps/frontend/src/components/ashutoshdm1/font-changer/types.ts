import type { FontItem, FontCategory } from './FontData';

export type { FontItem, FontCategory };

export interface FontChangerProps {
  className?: string;
  defaultFont?: string;
  defaultPreviewText?: string;
  showTrigger?: boolean;
  variant?: 'fixed' | 'inline';
}

export interface FontChangerTriggerProps {
  onClick: () => void;
  isNavEnabled: boolean;
  selectedFont: string;
  onPrevFont: (e: React.MouseEvent) => void;
  onNextFont: (e: React.MouseEvent) => void;
  className?: string;
  variant?: 'fixed' | 'inline';
}

export interface FontChangerModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedFont: string;
  setSelectedFont: (font: string) => void;
  isGlobalEnabled: boolean;
  setIsGlobalEnabled: (enabled: boolean) => void;
  isNavEnabled: boolean;
  setIsNavEnabled: (enabled: boolean) => void;
  customText: string;
  setCustomText: (text: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  activeCategory: FontCategory;
  setActiveCategory: (category: FontCategory) => void;
  onSave: () => void;
  onReset: () => void;
  isPending: boolean;
}

import { X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useSettingStore } from './settingStore';
import { CustomR2Settings } from './CustomR2Settings';

interface CustomR2DialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Standalone BYOK (Cloudflare R2) dialog that can be opened from anywhere
 * via `useSettingStore().openByokDialog()` or controlled with `open` / `onOpenChange`.
 */
export function CustomR2Dialog({ open, onOpenChange }: CustomR2DialogProps) {
  const { isByokDialogOpen, closeByokDialog } = useSettingStore();

  const isOpen = open ?? isByokDialogOpen;
  const handleOpenChange = (nextOpen: boolean) => {
    if (onOpenChange) {
      onOpenChange(nextOpen);
    } else if (!nextOpen) {
      closeByokDialog();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent
        className="p-0 overflow-hidden flex flex-col rounded-2xl border border-border/60 bg-background shadow-2xl w-[calc(100vw-2rem)] sm:max-w-xl max-h-[90vh]"
        showCloseButton={false}
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 sm:py-3.5 border-b border-border/50 shrink-0">
          <DialogTitle className="text-sm font-semibold">
            BYOK — Cloudflare R2 Setup
          </DialogTitle>
          <button
            type="button"
            onClick={() => handleOpenChange(false)}
            className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer rounded-md p-1 hover:bg-muted"
            aria-label="Close BYOK dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto custom-scrollbar p-4 sm:p-6">
          <CustomR2Settings />
        </div>
      </DialogContent>
    </Dialog>
  );
}

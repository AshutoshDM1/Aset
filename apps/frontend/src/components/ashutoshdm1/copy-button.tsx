'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Copy, Check } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export interface CopyButtonProps {
  text: string;
  className?: string;
  successMessage?: string;
}

export function CopyButton({
  text,
  className,
  successMessage = 'Copied to clipboard',
}: CopyButtonProps) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success(successMessage);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={cn(
        'p-2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer flex items-center justify-center',
        className,
      )}
      aria-label="Copy"
    >
      <AnimatePresence mode="wait" initial={false}>
        {copied ? (
          <motion.div
            key="check"
            initial={{ opacity: 0, y: 3, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -3, filter: 'blur(4px)' }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            <Check className="size-4 text-green-500" />
          </motion.div>
        ) : (
          <motion.div
            key="copy"
            initial={{ opacity: 0, y: 3, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -3, filter: 'blur(4px)' }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            <Copy className="size-4" />
          </motion.div>
        )}
      </AnimatePresence>
    </button>
  );
}

export default CopyButton;

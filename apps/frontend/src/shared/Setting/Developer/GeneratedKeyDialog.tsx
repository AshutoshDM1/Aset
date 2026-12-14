import { useState } from 'react';
import { toast } from 'sonner';
import { Check, CheckCircle2, Copy, ShieldAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export interface GeneratedApiKeyCredentials {
  keyId: string;
  secretKey: string;
  name: string;
}

interface CredentialFieldProps {
  label: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
  inputClassName?: string;
}

function CredentialField({
  label,
  value,
  copied,
  onCopy,
  inputClassName,
}: CredentialFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </Label>
      <div className="flex gap-2">
        <Input
          readOnly
          value={value}
          className={cn(
            'h-8 text-xs font-mono bg-muted/20 select-all',
            inputClassName,
          )}
        />
        <Button
          size="icon"
          variant="outline"
          className="h-8 w-8 cursor-pointer"
          onClick={onCopy}
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </Button>
      </div>
    </div>
  );
}

interface GeneratedKeyDialogProps {
  generatedKey: GeneratedApiKeyCredentials | null;
  onClose: () => void;
}

/** One-time modal presenting newly created API key credentials for copying. */
export function GeneratedKeyDialog({
  generatedKey,
  onClose,
}: GeneratedKeyDialogProps) {
  const [copiedField, setCopiedField] = useState<'key' | 'secret' | null>(null);

  const copyToClipboard = (text: string, field: 'key' | 'secret') => {
    void navigator.clipboard.writeText(text);
    setCopiedField(field);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleClose = () => {
    setCopiedField(null);
    onClose();
  };

  return (
    <Dialog
      open={!!generatedKey}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent className="sm:max-w-md p-6 border border-border/60 rounded-2xl shadow-xl bg-background">
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold flex items-center gap-2">
            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500" />
            API Key Generated Successfully
          </DialogTitle>
          <DialogDescription className="sr-only">
            Credentials are displayed here once.
          </DialogDescription>
        </DialogHeader>

        <Alert
          variant="destructive"
          className="bg-destructive/10 text-destructive border-destructive/20 my-2"
        >
          <ShieldAlert className="h-4 w-4" />
          <AlertTitle className="text-xs font-semibold">
            Important Security Warning
          </AlertTitle>
          <AlertDescription className="text-[11px] leading-relaxed mt-1">
            Copy this <strong>Secret Key</strong> now. For security reasons, we
            do not store this key in plaintext and you{' '}
            <strong>cannot see it again</strong>.
          </AlertDescription>
        </Alert>

        <div className="space-y-4 py-2">
          <CredentialField
            label="Public Key ID (Key ID)"
            value={generatedKey?.keyId || ''}
            copied={copiedField === 'key'}
            onCopy={() => copyToClipboard(generatedKey?.keyId || '', 'key')}
          />

          <CredentialField
            label="Private Secret Key (API Secret)"
            value={generatedKey?.secretKey || ''}
            copied={copiedField === 'secret'}
            onCopy={() =>
              copyToClipboard(generatedKey?.secretKey || '', 'secret')
            }
            inputClassName="border-amber-500/20"
          />
        </div>

        <div className="flex justify-end pt-2">
          <Button
            size="sm"
            className="h-8 px-4 text-xs font-medium cursor-pointer"
            onClick={handleClose}
          >
            I have saved the Secret
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

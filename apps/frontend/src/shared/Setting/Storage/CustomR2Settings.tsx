import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CheckCircle2,
  Copy,
  HardDrive,
  Loader2,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { trpc } from '@/utils/trpc';

const CORS_SNIPPET = `[
  {
    "AllowedOrigins": ["*"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3600
  }
]`;

export function CustomR2Settings() {
  const queryClient = useQueryClient();
  const { data: r2Config, isPending } = useQuery(
    trpc.user.getR2Config.queryOptions(),
  );

  const [endpoint, setEndpoint] = useState('');
  const [bucket, setBucket] = useState('');
  const [accessKeyId, setAccessKeyId] = useState('');
  const [secretAccessKey, setSecretAccessKey] = useState('');
  const [publicBaseUrl, setPublicBaseUrl] = useState('');
  const [showCors, setShowCors] = useState(false);
  const [copiedCors, setCopiedCors] = useState(false);

  const invalidateAll = () => {
    queryClient.invalidateQueries({
      queryKey: trpc.user.getR2Config.queryKey(),
    });
    queryClient.invalidateQueries({ queryKey: trpc.user.me.queryKey() });
  };

  const saveMutation = useMutation({
    ...trpc.user.saveR2Config.mutationOptions(),
    onSuccess: () => {
      toast.success('Custom Cloudflare R2 connected successfully');
      setAccessKeyId('');
      setSecretAccessKey('');
      invalidateAll();
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to connect Cloudflare R2');
    },
  });

  const toggleMutation = useMutation({
    ...trpc.user.toggleR2Config.mutationOptions(),
    onSuccess: (res) => {
      toast.success(
        res.enabled ? 'Custom R2 storage enabled' : 'Reverted to ASET storage',
      );
      invalidateAll();
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to toggle custom R2');
    },
  });

  const deleteMutation = useMutation({
    ...trpc.user.deleteR2Config.mutationOptions(),
    onSuccess: () => {
      toast.success('Custom R2 credentials removed');
      setEndpoint('');
      setBucket('');
      setPublicBaseUrl('');
      invalidateAll();
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to remove R2 config');
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate({
      endpoint: (endpoint || r2Config?.endpoint || '').trim(),
      bucket: (bucket || r2Config?.bucket || '').trim(),
      accessKeyId: accessKeyId.trim(),
      secretAccessKey: secretAccessKey.trim(),
      publicBaseUrl: (publicBaseUrl || r2Config?.publicBaseUrl || '').trim(),
    });
  };

  const handleCopyCors = async () => {
    try {
      await navigator.clipboard.writeText(CORS_SNIPPET);
      setCopiedCors(true);
      setTimeout(() => setCopiedCors(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <HardDrive className="h-4.5 w-4.5 text-primary" />
            Bring Your Own Cloudflare R2
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Connect your own R2 bucket for unlimited storage at $0 extra cost.
          </p>
        </div>

        {!isPending && r2Config?.configured && (
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-muted-foreground">
              {r2Config.enabled ? 'Active' : 'Paused'}
            </span>
            <Switch
              checked={r2Config.enabled}
              disabled={toggleMutation.isPending}
              onCheckedChange={(checked) =>
                toggleMutation.mutate({ enabled: checked })
              }
            />
          </div>
        )}
      </div>

      {r2Config?.configured && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
            <div className="truncate">
              <p className="font-medium text-foreground truncate">
                Bucket: <span className="font-mono">{r2Config.bucket}</span>
              </p>
              <p className="text-muted-foreground truncate">
                Key:{' '}
                <span className="font-mono">{r2Config.maskedAccessKeyId}</span>
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={deleteMutation.isPending}
            onClick={() => deleteMutation.mutate()}
            className="text-destructive hover:text-destructive hover:bg-destructive/10 h-8 px-2.5 cursor-pointer shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5 mr-1" />
            Disconnect
          </Button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="r2-endpoint" className="text-xs">
            R2 S3 Endpoint
          </Label>
          <Input
            id="r2-endpoint"
            type="url"
            required={!r2Config?.configured}
            placeholder={
              r2Config?.endpoint ||
              'https://<account_id>.r2.cloudflarestorage.com'
            }
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
            className="h-8 text-xs font-mono"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="r2-bucket" className="text-xs">
            Bucket Name
          </Label>
          <Input
            id="r2-bucket"
            required={!r2Config?.configured}
            placeholder={r2Config?.bucket || 'my-aset-bucket'}
            value={bucket}
            onChange={(e) => setBucket(e.target.value)}
            className="h-8 text-xs font-mono"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="r2-public-url" className="text-xs">
            Public Base URL{' '}
            <span className="text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="r2-public-url"
            type="url"
            placeholder={r2Config?.publicBaseUrl || 'https://pub-xxx.r2.dev'}
            value={publicBaseUrl}
            onChange={(e) => setPublicBaseUrl(e.target.value)}
            className="h-8 text-xs font-mono"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="r2-access-key" className="text-xs">
            Access Key ID
          </Label>
          <Input
            id="r2-access-key"
            required
            placeholder="R2 Access Key ID"
            value={accessKeyId}
            onChange={(e) => setAccessKeyId(e.target.value)}
            className="h-8 text-xs font-mono"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="r2-secret-key" className="text-xs">
            Secret Access Key
          </Label>
          <Input
            id="r2-secret-key"
            type="password"
            required
            placeholder="R2 Secret Access Key"
            value={secretAccessKey}
            onChange={(e) => setSecretAccessKey(e.target.value)}
            className="h-8 text-xs font-mono"
          />
        </div>

        <div className="sm:col-span-2 flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => setShowCors((v) => !v)}
            className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-4 cursor-pointer"
          >
            {showCors ? 'Hide R2 CORS setup' : 'Need R2 CORS policy?'}
          </button>

          <Button
            type="submit"
            size="sm"
            disabled={saveMutation.isPending}
            className="cursor-pointer"
          >
            {saveMutation.isPending && (
              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
            )}
            {r2Config?.configured ? 'Update & Verify' : 'Test & Connect R2'}
          </Button>
        </div>
      </form>

      {showCors && (
        <div className="rounded-xl border border-border/60 bg-muted/30 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium">
              Add this CORS rule in Cloudflare R2 → Bucket → Settings:
            </p>
            <button
              type="button"
              onClick={handleCopyCors}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {copiedCors ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <pre className="text-[11px] font-mono overflow-x-auto bg-zinc-950 text-zinc-100 rounded-lg p-2.5">
            {CORS_SNIPPET}
          </pre>
        </div>
      )}
    </div>
  );
}

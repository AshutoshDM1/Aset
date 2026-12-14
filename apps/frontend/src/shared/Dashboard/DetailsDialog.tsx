import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatFileSize } from '@/utils/file/file-utils';
import { format } from 'date-fns';
import {
  Star,
  FileIcon as LucideFileIcon,
  FolderIcon,
  ExternalLink,
  Copy,
  Check,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { trpc } from '@/utils/trpc';
import { useQueryClient, useMutation, useQuery } from '@tanstack/react-query';
import {
  isImageFileName,
  isPdfFileName,
  isVideoFileName,
} from '@/utils/file/file-utils';
import FileThumbnail from './FileThumbnail';

interface CopyableDetailFieldProps {
  label: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
  copyTitle: string;
  openHref?: string;
  openTitle?: string;
}

function CopyableDetailField({
  label,
  value,
  copied,
  onCopy,
  copyTitle,
  openHref,
  openTitle,
}: CopyableDetailFieldProps) {
  return (
    <div className="space-y-1.5">
      <span className="text-[11px] font-medium text-muted-foreground block">
        {label}
      </span>
      <div className="flex items-center gap-1.5">
        <code className="flex-1 min-w-0 truncate rounded-lg border border-border/60 bg-muted/30 px-2.5 py-1.5 text-xs font-mono text-foreground/90 select-all">
          {value}
        </code>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-7 shrink-0 rounded-lg border-border/60 cursor-pointer"
          onClick={onCopy}
          title={copyTitle}
          aria-label={copyTitle}
        >
          {copied ? (
            <Check className="size-3.5 text-emerald-500" />
          ) : (
            <Copy className="size-3.5 text-muted-foreground" />
          )}
        </Button>
        {openHref && (
          <Button
            variant="outline"
            size="icon"
            className="size-7 shrink-0 rounded-lg border-border/60 cursor-pointer"
            asChild
            title={openTitle}
          >
            <a
              href={openHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={openTitle}
            >
              <ExternalLink className="size-3.5 text-muted-foreground" />
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}

interface DetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  id: string;
  type: 'folder' | 'file';
  name: string;
  sizeMb?: number;
  createdAt?: Date | string;
  starred?: boolean;
  trashed?: boolean;
  url?: string;
  thumbnailUrl?: string | null;
  hasThumbnail?: boolean;
  thumbnailStatus?: string | null;
  onRefetch?: () => void;
  processingStatus?: string | null;
}

export function DetailsDialog({
  open,
  onOpenChange,
  id,
  type,
  name,
  sizeMb,
  createdAt,
  starred = false,
  trashed = false,
  url,
  thumbnailUrl,
  hasThumbnail,
  thumbnailStatus,
  onRefetch,
  processingStatus,
}: DetailsDialogProps) {
  const queryClient = useQueryClient();
  const [copiedId, setCopiedId] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedThumbnail, setCopiedThumbnail] = useState(false);

  const { data: thumbnailInfo, refetch: refetchThumbnailInfo } = useQuery({
    ...trpc.file.getThumbnailStatus.queryOptions({ fileId: id }),
    enabled: open && type === 'file' && Boolean(id),
    refetchInterval: (query) => {
      const status = query.state.data?.thumbnailStatus;
      return status === 'queued' || status === 'processing' ? 2500 : false;
    },
  });

  const effectiveHasThumbnail =
    thumbnailInfo?.hasThumbnail ?? hasThumbnail ?? Boolean(thumbnailUrl);
  const effectiveThumbnailStatus =
    thumbnailInfo?.thumbnailStatus ?? thumbnailStatus ?? null;
  const effectiveThumbnailUrl =
    thumbnailInfo?.thumbnailUrl ?? thumbnailUrl ?? null;
  const isThumbnailSupported =
    thumbnailInfo?.isSupported ??
    (isImageFileName(name) || isVideoFileName(name) || isPdfFileName(name));
  const isFileOwner = thumbnailInfo?.isOwner ?? true;

  const prevStatusRef = useRef<{ id: string; status: string | null }>({
    id,
    status: effectiveThumbnailStatus,
  });
  useEffect(() => {
    const prev = prevStatusRef.current;
    if (
      open &&
      type === 'file' &&
      prev.id === id &&
      (prev.status === 'queued' || prev.status === 'processing') &&
      (effectiveThumbnailStatus === 'completed' ||
        effectiveThumbnailStatus === 'failed')
    ) {
      void queryClient.invalidateQueries(trpc.file.listByFolder.queryFilter());
      void queryClient.invalidateQueries(trpc.file.getRecent.queryFilter());
      void queryClient.invalidateQueries(trpc.file.getStarred.queryFilter());
      void queryClient.invalidateQueries(trpc.file.getTrash.queryFilter());
      void queryClient.invalidateQueries(
        trpc.file.getMissingThumbnails.queryFilter(),
      );
      void queryClient.invalidateQueries(
        trpc.file.getThumbnailQueue.queryFilter(),
      );
      void queryClient.invalidateQueries(
        trpc.file.getThumbnailStats.queryFilter(),
      );
      void queryClient.invalidateQueries(
        trpc.file.getThumbnailHistory.queryFilter(),
      );
      onRefetch?.();
    }
    prevStatusRef.current = { id, status: effectiveThumbnailStatus };
  }, [id, effectiveThumbnailStatus, open, type, queryClient, onRefetch]);

  const regenerateThumbnailMutation = useMutation({
    ...trpc.file.regenerateThumbnail.mutationOptions(),
    onSuccess: (res) => {
      toast.success(
        res.alreadyQueued
          ? 'Thumbnail is already in the generation queue'
          : 'Thumbnail generation queued',
      );
      void refetchThumbnailInfo();
      void queryClient.invalidateQueries(
        trpc.file.getMissingThumbnails.queryFilter(),
      );
      void queryClient.invalidateQueries(
        trpc.file.getThumbnailQueue.queryFilter(),
      );
      void queryClient.invalidateQueries(
        trpc.file.getThumbnailStats.queryFilter(),
      );
      void queryClient.invalidateQueries(trpc.file.listByFolder.queryFilter());
      void queryClient.invalidateQueries(trpc.file.getRecent.queryFilter());
      onRefetch?.();
    },
    onError: (err) => {
      toast.error(err.message || 'Could not queue thumbnail regeneration');
    },
  });

  const isThumbnailActive =
    effectiveThumbnailStatus === 'queued' ||
    effectiveThumbnailStatus === 'processing';

  const folderStarMutation = useMutation({
    ...trpc.folder.toggleStar.mutationOptions(),
    onSuccess: () => {
      void queryClient.invalidateQueries(trpc.folder.list.queryFilter());
      void queryClient.invalidateQueries(trpc.folder.getStarred.queryFilter());
      onRefetch?.();
    },
  });

  const fileStarMutation = useMutation({
    ...trpc.file.toggleStar.mutationOptions(),
    onSuccess: () => {
      void queryClient.invalidateQueries(trpc.file.getRecent.queryFilter());
      void queryClient.invalidateQueries(trpc.file.getStarred.queryFilter());
      onRefetch?.();
    },
  });

  const isStarPending =
    type === 'folder'
      ? folderStarMutation.isPending
      : fileStarMutation.isPending;

  const handleStarToggle = () => {
    if (type === 'folder') {
      folderStarMutation.mutate({ id, starred: !starred });
    } else {
      fileStarMutation.mutate({ id, starred: !starred });
    }
  };

  const formattedDate = createdAt
    ? format(new Date(createdAt), 'PPP p')
    : 'Not available';

  const formattedSize =
    sizeMb !== undefined ? formatFileSize(sizeMb) : 'Unknown size';

  const fileExtension =
    type === 'file'
      ? name.substring(name.lastIndexOf('.') + 1).toUpperCase()
      : 'FOLDER';

  const copyToClipboard = async (
    text: string,
    fieldType: 'id' | 'url' | 'thumbnail',
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      if (fieldType === 'url') {
        setCopiedUrl(true);
        setTimeout(() => setCopiedUrl(false), 2000);
      } else if (fieldType === 'thumbnail') {
        setCopiedThumbnail(true);
        setTimeout(() => setCopiedThumbnail(false), 2000);
      } else {
        setCopiedId(true);
        setTimeout(() => setCopiedId(false), 2000);
      }
      toast.success(
        fieldType === 'id'
          ? 'ID copied to clipboard'
          : 'URL copied to clipboard',
      );
    } catch {
      toast.error('Failed to copy to clipboard');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        className="p-0 overflow-hidden flex flex-col gap-0 rounded-2xl border border-border/60 bg-background shadow-2xl w-[calc(100vw-2rem)] sm:max-w-[460px] max-h-[calc(100dvh-2rem)]"
        showCloseButton={false}
      >
        {/* Identity Header */}
        <div className="px-5 py-4 border-b border-border/50 flex items-center gap-3.5 shrink-0">
          <div
            className={cn(
              'size-12 flex items-center justify-center rounded-xl shrink-0 select-none pointer-events-none',
              type === 'file' && effectiveThumbnailUrl
                ? 'overflow-hidden bg-muted/40 border border-border/60'
                : type === 'folder'
                  ? 'bg-amber-500/10 border border-amber-500/20'
                  : 'bg-muted/30',
            )}
          >
            {type === 'folder' ? (
              <FolderIcon className="size-6 text-amber-500 fill-current" />
            ) : (
              <FileThumbnail
                name={name}
                thumbnailUrl={effectiveThumbnailUrl}
                view="grid"
                outerSvg={true}
                fallbackIcon={LucideFileIcon}
                fallbackColorClass="text-muted-foreground"
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <DialogTitle
              className="text-sm font-semibold text-foreground truncate"
              title={name}
            >
              {name}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-0.5 truncate">
              {type === 'folder' ? 'Folder' : `${fileExtension} File`}
            </DialogDescription>
          </div>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer rounded-md p-1.5 hover:bg-muted shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-1 focus-visible:ring-offset-background"
            aria-label="Close details"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar [scrollbar-gutter:stable] px-5 py-4 space-y-5">
          {/* Metadata Hairline List */}
          <div className="border-b border-border/50 divide-y divide-border/50">
            <div className="flex items-center justify-between gap-4 pb-3">
              <span className="text-xs font-medium text-muted-foreground shrink-0">
                Size
              </span>
              <span className="text-xs font-medium text-foreground tabular-nums text-right truncate">
                {formattedSize}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <span className="text-xs font-medium text-muted-foreground shrink-0">
                Created
              </span>
              <span
                className="text-xs font-medium text-foreground tabular-nums text-right truncate"
                title={formattedDate}
              >
                {formattedDate}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <span className="text-xs font-medium text-muted-foreground shrink-0">
                Starred
              </span>
              <button
                type="button"
                disabled={isStarPending}
                aria-pressed={starred}
                onClick={handleStarToggle}
                className={cn(
                  'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium border transition-colors select-none cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:opacity-50',
                  starred
                    ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/15'
                    : 'bg-background text-muted-foreground border-border/60 hover:bg-muted/50 hover:text-foreground',
                )}
              >
                {isStarPending ? (
                  <Loader2 className="size-3 animate-spin text-primary" />
                ) : (
                  <Star
                    className={cn(
                      'size-3 shrink-0',
                      starred &&
                        'fill-current text-amber-500 dark:text-amber-400',
                    )}
                  />
                )}
                <span>{starred ? 'Yes' : 'No'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <span className="text-xs font-medium text-muted-foreground shrink-0">
                In Trash
              </span>
              {trashed ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-destructive/10 text-destructive border border-destructive/25">
                  Yes
                </span>
              ) : (
                <span className="text-xs font-medium text-muted-foreground">
                  No
                </span>
              )}
            </div>

            {type === 'file' && (
              <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="text-xs font-medium text-muted-foreground shrink-0">
                  Thumbnail
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium border',
                      isThumbnailActive
                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25'
                        : effectiveHasThumbnail
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                          : effectiveThumbnailStatus === 'failed'
                            ? 'bg-destructive/10 text-destructive border-destructive/25'
                            : 'bg-muted/50 text-muted-foreground border-border/60',
                    )}
                  >
                    {isThumbnailActive && (
                      <Loader2 className="size-3 animate-spin" />
                    )}
                    {effectiveHasThumbnail ? 'True' : 'False'}
                    {isThumbnailActive &&
                      ` (${effectiveThumbnailStatus === 'processing' ? 'Generating' : 'Queued'})`}
                    {!isThumbnailActive &&
                      !effectiveHasThumbnail &&
                      effectiveThumbnailStatus === 'failed' &&
                      ' (Failed)'}
                  </span>

                  {isFileOwner && !trashed && isThumbnailSupported && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={
                        regenerateThumbnailMutation.isPending ||
                        isThumbnailActive
                      }
                      onClick={() =>
                        regenerateThumbnailMutation.mutate({ fileId: id })
                      }
                      className="h-7 px-2.5 rounded-lg text-xs font-medium gap-1.5 cursor-pointer border-border/60"
                    >
                      {regenerateThumbnailMutation.isPending ||
                      isThumbnailActive ? (
                        <>
                          <Loader2 className="size-3 animate-spin text-primary" />
                          {isThumbnailActive ? 'Processing...' : 'Queuing...'}
                        </>
                      ) : (
                        <>
                          <RefreshCw className="size-3" />
                          {effectiveHasThumbnail
                            ? 'Recreate Thumbnail'
                            : 'Generate Thumbnail'}
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            )}

            {type === 'file' &&
              (name.toLowerCase().endsWith('.mp4') ||
                name.toLowerCase().endsWith('.mkv') ||
                name.toLowerCase().endsWith('.mov') ||
                name.toLowerCase().endsWith('.webm')) && (
                <div className="flex items-center justify-between gap-4 py-3">
                  <span className="text-xs font-medium text-muted-foreground shrink-0">
                    Track Processing
                  </span>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium border',
                      processingStatus === 'completed'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                        : processingStatus === 'processing'
                          ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25'
                          : processingStatus === 'failed'
                            ? 'bg-destructive/10 text-destructive border-destructive/25'
                            : 'bg-muted/50 text-muted-foreground border-border/60',
                    )}
                  >
                    {processingStatus === 'processing' && (
                      <Loader2 className="size-3 animate-spin" />
                    )}
                    {processingStatus === 'processing' &&
                      'Extracting Tracks...'}
                    {processingStatus === 'completed' && 'Ready'}
                    {processingStatus === 'failed' && 'Failed / Not Found'}
                    {!processingStatus && 'Pending'}
                  </span>
                </div>
              )}
          </div>

          {/* Copyable Identifiers & Links */}
          <div className="space-y-3">
            <CopyableDetailField
              label="Unique ID"
              value={id}
              copied={copiedId}
              onCopy={() => copyToClipboard(id, 'id')}
              copyTitle="Copy ID"
            />

            {type === 'file' && url && (
              <CopyableDetailField
                label="Access Link"
                value={url}
                copied={copiedUrl}
                onCopy={() => copyToClipboard(url, 'url')}
                copyTitle="Copy URL"
                openHref={url}
                openTitle="Open in new tab"
              />
            )}

            {type === 'file' && effectiveThumbnailUrl && (
              <CopyableDetailField
                label="Thumbnail Link"
                value={effectiveThumbnailUrl}
                copied={copiedThumbnail}
                onCopy={() =>
                  copyToClipboard(effectiveThumbnailUrl, 'thumbnail')
                }
                copyTitle="Copy Thumbnail URL"
                openHref={effectiveThumbnailUrl}
                openTitle="Open thumbnail in new tab"
              />
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

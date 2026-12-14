import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Folder, FolderOpen, FolderPlus, Loader2, Plus } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { trpc } from '@/utils/trpc';
import { getDisclosureMotionProps, getUploadPressProps } from './uploadMotion';
import { useUploadStore } from './uploadStore';

export default function FolderSelectionStage() {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const { folderId, setFolderId, closeDialog } = useUploadStore();
  const [newFolderName, setNewFolderName] = useState('');
  const [showCreateFolder, setShowCreateFolder] = useState(false);

  // tRPC Queries & Mutations
  const ownedQuery = useQuery(trpc.folder.listAll.queryOptions());
  const sharedQuery = useQuery(trpc.folder.listShared.queryOptions());

  const loadingFolders = ownedQuery.isLoading || sharedQuery.isLoading;

  const createFolderMutation = useMutation(
    trpc.folder.create.mutationOptions(),
  );

  const folders = useMemo(() => {
    const owned = ownedQuery.data ?? [];
    const shared = (sharedQuery.data ?? []).filter((f) => f.canUpload);
    return [
      ...owned.map((f) => ({ id: f.id, name: f.name, isShared: false })),
      ...shared.map((f) => ({ id: f.id, name: f.name, isShared: true })),
    ];
  }, [ownedQuery.data, sharedQuery.data]);

  // Pre-select the first available folder so users can drop files immediately
  useEffect(() => {
    if (!folderId && folders.length > 0) {
      setFolderId(folders[0].id);
    }
  }, [folderId, folders, setFolderId]);

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    const load = toast.loading('Creating folder...');
    try {
      const newFolder = await createFolderMutation.mutateAsync({
        name: newFolderName.trim(),
      });
      toast.success(`Folder "${newFolder.name}" created!`);
      await ownedQuery.refetch();
      setFolderId(newFolder.id);
      setNewFolderName('');
      setShowCreateFolder(false);
    } catch {
      toast.error('Could not create folder');
    } finally {
      toast.dismiss(load);
    }
  };

  if (loadingFolders) {
    return (
      <div className="flex items-center justify-center gap-2 text-xs font-medium text-muted-foreground py-5">
        <Loader2 className="size-4 animate-spin text-primary" />
        <span>Loading your folders...</span>
      </div>
    );
  }

  if (folders.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border/80 bg-muted/15 p-5 text-center space-y-3.5">
        <div className="flex justify-center">
          <div className="size-10 rounded-xl bg-muted border border-border/60 flex items-center justify-center text-muted-foreground">
            <FolderOpen className="size-5" />
          </div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold text-foreground">
            No active folders found
          </p>
          <p className="text-[11px] text-muted-foreground max-w-xs mx-auto leading-relaxed">
            You must create at least one folder before you can upload any files.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs rounded-lg border-border/60 cursor-pointer"
            onClick={() => {
              closeDialog();
              navigate('/dashboard/my-files');
            }}
          >
            Go to My Files
          </Button>
          <motion.button
            type="button"
            {...getUploadPressProps(true, shouldReduceMotion)}
            onClick={() => setShowCreateFolder(true)}
            className={cn(
              buttonVariants({ size: 'sm' }),
              'h-8 px-3 rounded-lg text-xs font-medium gap-1.5 cursor-pointer transition-colors active:translate-y-0',
            )}
          >
            <Plus className="size-3.5" />
            <span>Create Folder</span>
          </motion.button>
        </div>

        <AnimatePresence initial={false}>
          {showCreateFolder && (
            <motion.div
              {...getDisclosureMotionProps(shouldReduceMotion)}
              className="overflow-hidden"
            >
              <form
                onSubmit={handleCreateFolder}
                className="bg-background border border-border/60 p-3.5 rounded-xl space-y-2.5 mt-1 text-left"
              >
                <Label
                  htmlFor="new-folder-name"
                  className="text-xs font-medium text-foreground block"
                >
                  Create New Folder
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="new-folder-name"
                    className="flex-1 h-8 text-xs rounded-lg border-border/60"
                    placeholder="Folder name..."
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    disabled={createFolderMutation.isPending}
                    autoFocus
                  />
                  <Button
                    type="submit"
                    size="sm"
                    className="text-xs h-8 rounded-lg gap-1.5 cursor-pointer"
                    disabled={createFolderMutation.isPending}
                  >
                    {createFolderMutation.isPending && (
                      <Loader2 className="size-3.5 animate-spin" />
                    )}
                    Create
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-xs h-8 rounded-lg text-muted-foreground cursor-pointer"
                    onClick={() => setShowCreateFolder(false)}
                    disabled={createFolderMutation.isPending}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          Destination
        </span>
      </div>

      {/* 1-click folder pills + inline New folder */}
      <div
        role="radiogroup"
        aria-label="Destination folder"
        className="flex flex-wrap items-center justify-between gap-1.5 max-h-24 overflow-y-auto custom-scrollbar pr-0.5"
      >
        <div className="flex gap-1">
          {folders.map((f) => {
            const isSelected = folderId === f.id;

            return (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={createFolderMutation.isPending}
                onClick={() => setFolderId(f.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg py-1 text-xs font-medium transition-colors duration-150 cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-inset',
                  isSelected
                    ? 'bg-primary/10 border-primary/40 text-primary'
                    : 'bg-muted/70 border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50',
                )}
              >
                <Folder
                  className={cn(
                    'size-3.5 shrink-0 transition-colors duration-150',
                    isSelected && 'fill-current',
                  )}
                />
                <span className="truncate max-w-40">{f.name}</span>
                {f.isShared && (
                  <span className="text-[10px] opacity-70 shrink-0">
                    Shared
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-expanded={showCreateFolder}
          disabled={createFolderMutation.isPending}
          onClick={() => setShowCreateFolder((prev) => !prev)}
          className={cn(
            'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-dashed text-xs font-medium transition-colors duration-150 cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-inset',
            showCreateFolder
              ? 'border-foreground/40 bg-muted/60 text-foreground'
              : 'border-border/80 bg-transparent text-muted-foreground hover:text-foreground hover:border-foreground/30 hover:bg-muted/40',
          )}
        >
          <FolderPlus className="size-3.5 shrink-0" />
          <span>New folder</span>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {showCreateFolder && (
          <motion.div
            {...getDisclosureMotionProps(shouldReduceMotion)}
            className="overflow-hidden"
          >
            <form
              onSubmit={handleCreateFolder}
              className="bg-muted/20 border border-border/60 p-3.5 rounded-xl space-y-2.5 mt-1"
            >
              <Label
                htmlFor="inline-folder-name"
                className="text-xs font-medium text-foreground block"
              >
                Create New Folder
              </Label>
              <div className="flex gap-2">
                <Input
                  id="inline-folder-name"
                  className="flex-1 h-8 text-xs rounded-lg border-border/60 bg-background"
                  placeholder="Folder name..."
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  disabled={createFolderMutation.isPending}
                  autoFocus
                />
                <Button
                  type="submit"
                  size="sm"
                  className="text-xs h-8 rounded-lg gap-1.5 cursor-pointer"
                  disabled={createFolderMutation.isPending}
                >
                  {createFolderMutation.isPending && (
                    <Loader2 className="size-3.5 animate-spin" />
                  )}
                  Create
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-xs h-8 rounded-lg text-muted-foreground cursor-pointer"
                  onClick={() => setShowCreateFolder(false)}
                  disabled={createFolderMutation.isPending}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

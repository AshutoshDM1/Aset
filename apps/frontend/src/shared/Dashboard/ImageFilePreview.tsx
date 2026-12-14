import { useState, useMemo, useCallback } from 'react';
import { ImageIcon } from 'lucide-react';
import { ItemGridActions } from './ItemGridActions';
import { ImagePreviewDialog } from '@/components/Preview/ImagePreview/ImagePreviewDialog';
import FileThumbnail from './FileThumbnail';
import { cn } from '@/lib/utils';

import { truncateFileName } from '@/utils/file/file-utils';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

type SiblingImage = {
  id: string;
  name: string;
  url: string;
  starred?: boolean;
  trashed?: boolean;
  createdAt?: Date | string;
  sizeMb?: number;
  thumbnailUrl?: string | null;
  hasThumbnail?: boolean;
  thumbnailStatus?: string | null;
};

type ImageFilePreviewProps = {
  fileId: string;
  name: string;
  url: string;
  starred?: boolean;
  trashed?: boolean;
  onRefetch?: () => void;
  createdAt?: Date | string;
  sizeMb?: number;
  thumbnailUrl?: string | null;
  hasThumbnail?: boolean;
  thumbnailStatus?: string | null;
  allImages?: SiblingImage[];
};

const ImageFilePreview = ({
  fileId,
  name,
  url,
  starred,
  trashed,
  onRefetch,
  createdAt,
  sizeMb,
  thumbnailUrl,
  hasThumbnail,
  thumbnailStatus,
  allImages,
}: ImageFilePreviewProps) => {
  const [open, setOpen] = useState(false);
  const [optimizationStats, setOptimizationStats] = useState<{
    oldSize: number;
    newSize: number;
    savedPercent: number;
  } | null>(null);
  const [activeFile, setActiveFile] = useState<{
    id: string;
    name: string;
    url: string;
    starred?: boolean;
    trashed?: boolean;
    createdAt?: Date | string;
    sizeMb?: number;
    thumbnailUrl?: string | null;
    hasThumbnail?: boolean;
    thumbnailStatus?: string | null;
  } | null>(null);

  const currentImageIndex = useMemo(() => {
    if (!activeFile || !allImages) return -1;
    return allImages.findIndex((img) => img.id === activeFile.id);
  }, [activeFile, allImages]);

  const handlePrev = useCallback(() => {
    if (allImages && currentImageIndex > 0) {
      const prevImg = allImages[currentImageIndex - 1];
      setActiveFile({
        id: prevImg.id,
        name: prevImg.name,
        url: prevImg.url,
        starred: prevImg.starred,
        trashed: prevImg.trashed,
        createdAt: prevImg.createdAt,
        sizeMb: prevImg.sizeMb,
        thumbnailUrl: prevImg.thumbnailUrl,
        hasThumbnail: prevImg.hasThumbnail,
        thumbnailStatus: prevImg.thumbnailStatus,
      });
      setOptimizationStats(null);
    }
  }, [currentImageIndex, allImages]);

  const handleNext = useCallback(() => {
    if (allImages && currentImageIndex < allImages.length - 1) {
      const nextImg = allImages[currentImageIndex + 1];
      setActiveFile({
        id: nextImg.id,
        name: nextImg.name,
        url: nextImg.url,
        starred: nextImg.starred,
        trashed: nextImg.trashed,
        createdAt: nextImg.createdAt,
        sizeMb: nextImg.sizeMb,
        thumbnailUrl: nextImg.thumbnailUrl,
        hasThumbnail: nextImg.hasThumbnail,
        thumbnailStatus: nextImg.thumbnailStatus,
      });
      setOptimizationStats(null);
    }
  }, [currentImageIndex, allImages]);

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (!isOpen) {
      setOptimizationStats(null);
      setActiveFile(null);
    }
  };

  return (
    <>
      <div className="group relative">
        <ItemGridActions
          id={fileId}
          type="file"
          name={name}
          starred={starred}
          trashed={trashed}
          url={url}
          thumbnailUrl={thumbnailUrl}
          hasThumbnail={hasThumbnail}
          thumbnailStatus={thumbnailStatus}
          onRefetch={onRefetch}
          sizeMb={sizeMb}
          createdAt={createdAt}
        />
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => {
                setActiveFile({
                  id: fileId,
                  name,
                  url,
                  starred,
                  trashed,
                  createdAt,
                  sizeMb,
                  thumbnailUrl,
                  hasThumbnail,
                  thumbnailStatus,
                });
                setOpen(true);
              }}
              aria-label={`Preview ${name}`}
              className="w-full flex flex-col items-center rounded-2xl p-2 transition-transform duration-200 group-hover:-translate-y-1 cursor-pointer relative z-0"
            >
              <div
                className={cn(
                  'flex size-20 items-center justify-center overflow-hidden bg-muted ring-1 ring-border/60 rounded-2xl',
                )}
              >
                <FileThumbnail
                  name={name}
                  thumbnailUrl={thumbnailUrl}
                  fallbackIcon={ImageIcon}
                  fallbackColorClass="text-muted-foreground"
                />
              </div>
              <p className="text-xs text-foreground text-center w-20 mt-1.5 px-0.5 ">
                {truncateFileName(name)}
              </p>
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs max-w-64 break-all">
            {name}
          </TooltipContent>
        </Tooltip>
      </div>
      <ImagePreviewDialog
        open={open}
        onOpenChange={handleOpenChange}
        fileName={activeFile?.name ?? name}
        imageUrl={activeFile?.url ?? url}
        fileId={activeFile?.id ?? fileId}
        sizeMb={activeFile?.sizeMb ?? sizeMb}
        createdAt={activeFile?.createdAt ?? createdAt}
        starred={activeFile?.starred ?? starred}
        trashed={activeFile?.trashed ?? trashed}
        thumbnailUrl={activeFile?.thumbnailUrl ?? thumbnailUrl}
        hasThumbnail={activeFile?.hasThumbnail ?? hasThumbnail}
        thumbnailStatus={activeFile?.thumbnailStatus ?? thumbnailStatus}
        onRefetch={onRefetch}
        optimizationStats={optimizationStats}
        onOptimizeSuccess={(stats) => {
          setOptimizationStats(stats);
          const currentActive = activeFile;
          setOpen(false);
          setTimeout(() => {
            if (allImages && currentActive) {
              const updated = allImages.find((f) => f.id === currentActive.id);
              setActiveFile(updated || currentActive);
            }
            setOpen(true);
          }, 600);
        }}
        onPrev={allImages && currentImageIndex > 0 ? handlePrev : undefined}
        onNext={
          allImages && currentImageIndex < allImages.length - 1
            ? handleNext
            : undefined
        }
      />
    </>
  );
};

export default ImageFilePreview;

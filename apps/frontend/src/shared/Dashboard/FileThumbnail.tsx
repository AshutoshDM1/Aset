import * as React from 'react';
import { cn } from '@/lib/utils';
import {
  AudioFileIcon,
  CodeFileIcon,
  DefaultFileIcon,
  ImageFileIcon,
  PdfFileIcon,
  VideoFileIcon,
  ZipFileIcon,
  type FileIconColor,
} from '@/shared/Icons/Icons';

type FileThumbnailProps = {
  name: string;
  thumbnailUrl?: string | null;
  fallbackIcon?: React.ComponentType<{ className?: string }>;
  fallbackColorClass?: string;
  className?: string;
  outerSvg?: boolean;
  view?: 'list' | 'grid';
};

const TEXT_CODE_COLOR_MAP: Record<string, FileIconColor> = {
  MD: 'blue',
  MDX: 'blue',
  DOC: 'blue',
  DOCX: 'blue',
  TXT: 'emerald',
  LOG: 'emerald',
  CSV: 'emerald',
  XLS: 'emerald',
  XLSX: 'emerald',
  JSON: 'amber',
  YAML: 'amber',
  YML: 'amber',
  TOML: 'amber',
  XML: 'amber',
  ENV: 'amber',
  HTML: 'orange',
  CSS: 'orange',
  SCSS: 'orange',
  JS: 'violet',
  JSX: 'violet',
  TS: 'violet',
  TSX: 'violet',
  PY: 'violet',
  GO: 'violet',
  RS: 'violet',
};

export default function FileThumbnail({
  name,
  thumbnailUrl,
  className,
}: FileThumbnailProps) {
  const [erroredUrl, setErroredUrl] = React.useState<string | null>(null);
  const errored = Boolean(thumbnailUrl && erroredUrl === thumbnailUrl);

  const dot = name.lastIndexOf('.');
  const ext = dot > 0 ? name.slice(dot + 1).toUpperCase() : '';

  if (thumbnailUrl && !errored) {
    return (
      <img
        src={thumbnailUrl}
        alt=""
        loading="lazy"
        className={cn(
          'size-full object-cover select-none pointer-events-none',
          className,
        )}
        onError={() => setErroredUrl(thumbnailUrl)}
      />
    );
  }

  if (!ext) {
    return <DefaultFileIcon className={className} label="FILE" />;
  }

  if (ext === 'PDF') {
    return <PdfFileIcon className={className} label={ext} />;
  }

  if (['MP4', 'MKV', 'MOV', 'WEBM'].includes(ext)) {
    return <VideoFileIcon className={className} label={ext} />;
  }

  if (['PNG', 'JPG', 'JPEG', 'WEBP', 'GIF', 'SVG'].includes(ext)) {
    return <ImageFileIcon className={className} label={ext} />;
  }

  if (ext in TEXT_CODE_COLOR_MAP) {
    return (
      <CodeFileIcon
        className={className}
        label={ext}
        color={TEXT_CODE_COLOR_MAP[ext]}
      />
    );
  }

  if (['ZIP', 'RAR', '7Z', 'TAR', 'GZ'].includes(ext)) {
    return <ZipFileIcon className={className} label={ext} />;
  }

  if (['MP3', 'WAV', 'FLAC', 'OGG', 'M4A'].includes(ext)) {
    return <AudioFileIcon className={className} label={ext} />;
  }

  return <DefaultFileIcon className={className} label={ext} />;
}

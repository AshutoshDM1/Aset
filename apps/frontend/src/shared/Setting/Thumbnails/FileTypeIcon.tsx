import { FileText, ImageIcon, Video } from 'lucide-react';

interface FileTypeIconProps {
  fileType: string;
}

/** Small semantic icon distinguishing image, video, and PDF files. */
export function FileTypeIcon({ fileType }: FileTypeIconProps) {
  if (fileType === 'video') {
    return <Video className="size-3.5 text-indigo-500 shrink-0" />;
  }
  if (fileType === 'pdf') {
    return <FileText className="size-3.5 text-rose-500 shrink-0" />;
  }
  return <ImageIcon className="size-3.5 text-emerald-500 shrink-0" />;
}

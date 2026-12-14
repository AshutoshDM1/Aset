import { cn } from '@/lib/utils';

export type FileIconColor =
  | 'red'
  | 'blue'
  | 'emerald'
  | 'amber'
  | 'violet'
  | 'orange'
  | 'indigo'
  | 'cyan'
  | 'pink'
  | 'yellow'
  | 'slate';

export type FileIconProps = {
  className?: string;
  label?: string;
  outerSvg?: boolean;
  view?: 'list' | 'grid';
  color?: FileIconColor;
};

interface ColorSpec {
  fillClass: string;
  inkClass: string;
}

const COLOR_PALETTE: Record<FileIconColor, ColorSpec> = {
  red: { fillClass: 'fill-rose-400', inkClass: 'fill-rose-700' },
  blue: { fillClass: 'fill-blue-400', inkClass: 'fill-blue-700' },
  emerald: { fillClass: 'fill-emerald-400', inkClass: 'fill-emerald-700' },
  amber: { fillClass: 'fill-amber-400', inkClass: 'fill-amber-700' },
  violet: { fillClass: 'fill-violet-400', inkClass: 'fill-violet-700' },
  orange: { fillClass: 'fill-orange-400', inkClass: 'fill-orange-700' },
  indigo: { fillClass: 'fill-indigo-400', inkClass: 'fill-indigo-700' },
  cyan: { fillClass: 'fill-cyan-400', inkClass: 'fill-cyan-700' },
  pink: { fillClass: 'fill-pink-400', inkClass: 'fill-pink-700' },
  yellow: { fillClass: 'fill-yellow-400', inkClass: 'fill-yellow-700' },
  slate: { fillClass: 'fill-slate-400', inkClass: 'fill-slate-700' },
};

function FileDocIcon({
  className,
  label,
  color = 'slate',
}: {
  className?: string;
  label: string;
  color?: FileIconColor;
}) {
  const palette = COLOR_PALETTE[color];
  const badgeLabel = label.slice(0, 4).toUpperCase();
  const fontSize =
    badgeLabel.length >= 4 ? 7.2 : badgeLabel.length === 3 ? 8.2 : 9;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn('size-full select-none shrink-0', className)}
    >
      {/* Flat colorful folded document silhouette */}
      <path
        d="M17 8h23l12 12v31a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5V13a5 5 0 0 1 5-5z"
        className={palette.fillClass}
      />

      {/* Top-right folded corner */}
      <path d="M40 8v9a3 3 0 0 0 3 3h9L40 8z" className="fill-white/40" />

      {/* Minimal document content hints */}
      <rect
        x="18"
        y="19"
        width="14"
        height="2.8"
        rx="1.4"
        className="fill-white/65"
      />
      <rect
        x="18"
        y="24.5"
        width="10"
        height="2.8"
        rx="1.4"
        className="fill-white/45"
      />

      {/* Crisp extension badge pill */}
      <rect
        x="16"
        y="35"
        width="32"
        height="14"
        rx="4"
        className="fill-white/95"
      />
      <text
        x="32"
        y="42.4"
        textAnchor="middle"
        dominantBaseline="central"
        className={palette.inkClass}
        fontSize={fontSize}
        fontWeight="400"
        letterSpacing="0.03em"
        fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
      >
        {badgeLabel}
      </text>
    </svg>
  );
}

export function PdfFileIcon({
  className,
  label = 'PDF',
  color = 'red',
}: FileIconProps) {
  return <FileDocIcon color={color} label={label} className={className} />;
}

export function ImageFileIcon({
  className,
  label = 'PNG',
  color = 'cyan',
}: FileIconProps) {
  return <FileDocIcon color={color} label={label} className={className} />;
}

export function VideoFileIcon({
  className,
  label = 'MP4',
  color = 'indigo',
}: FileIconProps) {
  return <FileDocIcon color={color} label={label} className={className} />;
}

export function CodeFileIcon({
  className,
  label = 'CODE',
  color = 'violet',
}: FileIconProps) {
  return <FileDocIcon color={color} label={label} className={className} />;
}

export function ZipFileIcon({
  className,
  label = 'ZIP',
  color = 'yellow',
}: FileIconProps) {
  return <FileDocIcon color={color} label={label} className={className} />;
}

export function AudioFileIcon({
  className,
  label = 'MP3',
  color = 'pink',
}: FileIconProps) {
  return <FileDocIcon color={color} label={label} className={className} />;
}

export function DefaultFileIcon({
  className,
  label = 'FILE',
  color = 'slate',
}: FileIconProps) {
  return <FileDocIcon color={color} label={label} className={className} />;
}

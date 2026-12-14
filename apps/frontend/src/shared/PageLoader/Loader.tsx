import {
  Loader as EasyUILoader,
  type LoaderProps,
} from '@/components/ui/loader';
import { cn } from '@/lib/utils';

const Loader = ({
  variant = 'arc',
  size = 32,
  label = 'Loading',
  className,
  ...props
}: LoaderProps) => {
  return (
    <div className="flex items-center justify-center">
      <EasyUILoader
        variant={variant}
        size={size}
        label={label}
        className={cn('text-primary', className)}
        {...props}
      />
    </div>
  );
};

export default Loader;

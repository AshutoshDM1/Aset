import { User } from 'lucide-react';

interface ProfileIdentityProps {
  name: string;
  email: string;
  username?: string | null;
  imageUrl?: string;
}

/** Displays the user avatar, display name, primary email, and optional handle. */
export function ProfileIdentity({
  name,
  email,
  username,
  imageUrl,
}: ProfileIdentityProps) {
  return (
    <div className="flex items-center gap-3.5">
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={name}
          className="size-12 rounded-full object-cover border border-border/60 shrink-0"
        />
      ) : (
        <div className="size-12 rounded-full bg-muted border border-border/60 flex items-center justify-center text-muted-foreground shrink-0">
          <User className="size-5" />
        </div>
      )}
      <div className="min-w-0 flex-1 space-y-0.5">
        <h4 className="text-sm font-medium text-foreground truncate">{name}</h4>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <span className="truncate">{email}</span>
          {username && (
            <>
              <span aria-hidden="true" className="text-border">
                &middot;
              </span>
              <span className="truncate">@{username}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

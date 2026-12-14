import { useUser } from '@clerk/react';
import { MotionConfig } from 'motion/react';
import { ProfileIdentity } from './ProfileIdentity';
import { ThemeSelector } from './ThemeSelector';

export function ProfileSettings() {
  const { user, isLoaded } = useUser();

  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <span className="text-sm font-medium">Loading user profile...</span>
      </div>
    );
  }

  const email = user?.primaryEmailAddress?.emailAddress ?? 'No email address';
  const name = user?.fullName ?? user?.username ?? 'Optix User';
  const userId = user?.id ?? '';
  const createdAt = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6">
        <div>
          <h3 className="text-base font-semibold text-foreground tracking-tight">
            My Profile
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            Manage your personal account profile, credentials, and app visual
            preferences.
          </p>
        </div>

        <ProfileIdentity
          name={name}
          email={email}
          username={user?.username}
          imageUrl={user?.imageUrl}
        />

        {/* Account Details & Appearance Rows */}
        <div className="border-y border-border/60 divide-y divide-border/50">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4 py-3.5">
            <span className="text-xs font-medium text-muted-foreground shrink-0">
              User ID
            </span>
            <code className="text-xs font-mono text-foreground select-all truncate min-w-0 sm:text-right">
              {userId || 'N/A'}
            </code>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4 py-3.5">
            <span className="text-xs font-medium text-muted-foreground shrink-0">
              Joined
            </span>
            <span className="text-xs font-medium text-foreground tabular-nums sm:text-right">
              {createdAt || 'N/A'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4 py-3.5">
            <span className="text-xs font-medium text-muted-foreground shrink-0">
              App Appearance
            </span>
            <ThemeSelector />
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}

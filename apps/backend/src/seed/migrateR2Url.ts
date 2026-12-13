import { db } from '../utils/db';

interface UrlTarget {
  label: string;
  table: 'File' | 'SubtitleTrack' | 'AudioTrack';
  column: 's3Url' | 'thumbnailUrl';
}

const URL_TARGETS: readonly UrlTarget[] = [
  { label: 'File.s3Url', table: 'File', column: 's3Url' },
  { label: 'File.thumbnailUrl', table: 'File', column: 'thumbnailUrl' },
  { label: 'SubtitleTrack.s3Url', table: 'SubtitleTrack', column: 's3Url' },
  { label: 'AudioTrack.s3Url', table: 'AudioTrack', column: 's3Url' },
];

interface MigrationOptions {
  oldBase: string;
  newBase: string;
  dryRun: boolean;
}

function normalizeBaseUrl(raw: string, flagName: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid URL for ${flagName}: "${raw}"`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`${flagName} must use http or https: "${raw}"`);
  }
  return trimmed;
}

function printUsage(): void {
  console.log(`Usage: tsx src/seed/migrateR2Url.ts --old=<oldBaseUrl> [--new=<newBaseUrl>] [--dry-run]

Options:
  --old=<url>   Previous public R2 base URL to replace (required)
  --new=<url>   New public R2 base URL (defaults to R2_PUBLIC_BASE_URL env var)
  --dry-run     Preview matching row counts without modifying the database
  -h, --help    Show this help message`);
}

function parseCliArgs(argv: string[]): MigrationOptions | null {
  if (argv.includes('--help') || argv.includes('-h')) {
    printUsage();
    return null;
  }

  let rawOld = '';
  let rawNew = process.env.R2_PUBLIC_BASE_URL ?? '';
  let dryRun = false;

  for (const arg of argv) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg.startsWith('--old=')) {
      rawOld = arg.slice('--old='.length);
    } else if (arg.startsWith('--new=')) {
      rawNew = arg.slice('--new='.length);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (!rawOld) {
    throw new Error('Missing required flag --old=<oldBaseUrl>');
  }
  if (!rawNew) {
    throw new Error(
      'Missing --new=<newBaseUrl> (and R2_PUBLIC_BASE_URL is not set)',
    );
  }

  const oldBase = normalizeBaseUrl(rawOld, '--old');
  const newBase = normalizeBaseUrl(rawNew, '--new');
  if (oldBase === newBase) {
    throw new Error('--old and --new URLs are identical; nothing to migrate.');
  }

  return { oldBase, newBase, dryRun };
}

/**
 * Counts how many rows in a target table/column start with `oldBase` (or exact match).
 */
async function countMatchingRows(
  target: UrlTarget,
  oldBase: string,
): Promise<number> {
  const prefixPattern = `${oldBase}/%`;
  const rows = await db.$queryRawUnsafe<Array<{ count: bigint }>>(
    `SELECT COUNT(*)::bigint AS count FROM "${target.table}" WHERE "${target.column}" = $1 OR "${target.column}" LIKE $2`,
    oldBase,
    prefixPattern,
  );
  return Number(rows[0]?.count ?? 0);
}

/**
 * Replaces `oldBase` prefix with `newBase` across all R2 URL columns in one transaction.
 */
async function main(): Promise<void> {
  const options = parseCliArgs(process.argv.slice(2));
  if (!options) return;

  const { oldBase, newBase, dryRun } = options;
  console.log(`Mode: ${dryRun ? 'DRY RUN (no DB writes)' : 'LIVE UPDATE'}`);
  console.log(`Old base: ${oldBase}`);
  console.log(`New base: ${newBase}\n`);

  const counts = await Promise.all(
    URL_TARGETS.map(async (target) => ({
      target,
      count: await countMatchingRows(target, oldBase),
    })),
  );

  for (const { target, count } of counts) {
    console.log(`  ${target.label}: ${count} matching row(s)`);
  }

  const totalMatches = counts.reduce((sum, item) => sum + item.count, 0);
  if (totalMatches === 0 || dryRun) {
    console.log(
      dryRun
        ? '\nDry run complete. Re-run without --dry-run to apply updates.'
        : '\nNo matching rows found. Database unchanged.',
    );
    return;
  }

  const prefixPattern = `${oldBase}/%`;
  const updatedCounts = await db.$transaction(async (tx) => {
    const results: Array<{ label: string; updated: number }> = [];
    for (const target of URL_TARGETS) {
      // Only rewrite rows matching exact base or `<oldBase>/...` so unrelated substrings are untouched.
      const updated = await tx.$executeRawUnsafe(
        `UPDATE "${target.table}"
         SET "${target.column}" = $2 || SUBSTRING("${target.column}" FROM LENGTH($1) + 1)
         WHERE "${target.column}" = $1 OR "${target.column}" LIKE $3`,
        oldBase,
        newBase,
        prefixPattern,
      );
      results.push({ label: target.label, updated });
    }
    return results;
  });

  console.log('\nMigration applied:');
  for (const row of updatedCounts) {
    console.log(`  ${row.label}: ${row.updated} row(s) updated`);
  }
}

main()
  .catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Migration failed: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });

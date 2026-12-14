import { Key, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export interface ApiKeyRow {
  id: string;
  name: string;
  keyId: string;
  folder?: { name: string } | null;
}

interface ApiKeysTableProps {
  apiKeys: readonly ApiKeyRow[] | undefined;
  isPending: boolean;
  isDeleting: boolean;
  onDelete: (id: string) => void;
}

/** Displays active developer API keys and allows revoking individual keys. */
export function ApiKeysTable({
  apiKeys,
  isPending,
  isDeleting,
  onDelete,
}: ApiKeysTableProps) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Active API Keys
      </h3>

      {isPending ? (
        <div className="text-xs text-muted-foreground p-4 text-center border border-dashed rounded-xl">
          Loading keys...
        </div>
      ) : apiKeys && apiKeys.length > 0 ? (
        <div className="border border-border/50 rounded-xl overflow-hidden bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs">Name</TableHead>
                <TableHead className="text-xs">Public Key ID</TableHead>
                <TableHead className="text-xs">Scope / Folder</TableHead>
                <TableHead className="text-xs w-[80px] text-right">
                  Action
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {apiKeys.map((key) => (
                <TableRow key={key.id}>
                  <TableCell className="text-xs font-medium">
                    {key.name}
                  </TableCell>
                  <TableCell className="text-xs font-mono select-all">
                    {key.keyId}
                  </TableCell>
                  <TableCell className="text-xs">
                    {key.folder ? (
                      <span className="inline-flex items-center gap-1 text-primary bg-primary/5 px-2 py-0.5 rounded-full font-medium">
                        {key.folder.name}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Full Access</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive cursor-pointer"
                      disabled={isDeleting}
                      onClick={() => {
                        if (
                          confirm(
                            'Are you sure you want to revoke this API key? Extenal integrations using this key will immediately fail.',
                          )
                        ) {
                          onDelete(key.id);
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center p-8 text-center border border-dashed border-border/80 rounded-xl bg-muted/5">
          <Key className="h-8 w-8 text-muted-foreground/45 mb-2" />
          <p className="text-xs font-medium">No API keys generated yet</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Create an API key above to start uploading files programmatically.
          </p>
        </div>
      )}
    </div>
  );
}

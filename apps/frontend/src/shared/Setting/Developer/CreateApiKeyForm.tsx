import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface FolderOption {
  id: string;
  name: string;
}

interface CreateApiKeyFormProps {
  name: string;
  onNameChange: (value: string) => void;
  folderId: string;
  onFolderIdChange: (value: string) => void;
  folders: readonly FolderOption[] | undefined;
  isPending: boolean;
  onSubmit: (e: FormEvent) => void;
}

/** Form for creating a new API key with optional folder restriction. */
export function CreateApiKeyForm({
  name,
  onNameChange,
  folderId,
  onFolderIdChange,
  folders,
  isPending,
  onSubmit,
}: CreateApiKeyFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-4 p-4 rounded-xl border border-border/60 bg-muted/10"
    >
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Create New API Key
      </h3>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
        <div className="flex-1 flex flex-col gap-1.5 min-w-0">
          <Label htmlFor="key-name" className="text-xs">
            Key Name
          </Label>
          <Input
            id="key-name"
            placeholder="e.g. Production server"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            className="h-9 text-xs"
          />
        </div>

        <div className="flex-1 flex flex-col gap-1.5 min-w-0">
          <Label htmlFor="key-folder" className="text-xs">
            Restricted Folder
          </Label>
          <Select
            value={folderId || 'unrestricted'}
            onValueChange={(val) =>
              onFolderIdChange(val === 'unrestricted' ? '' : val)
            }
          >
            <SelectTrigger
              id="key-folder"
              className="w-full h-9 text-xs justify-between cursor-pointer"
            >
              <SelectValue placeholder="Full Drive Access (Unrestricted)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unrestricted">
                Full Drive Access (Unrestricted)
              </SelectItem>
              {folders?.map((folder) => (
                <SelectItem key={folder.id} value={folder.id}>
                  Only Folder: {folder.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button
          type="submit"
          size="sm"
          className="cursor-pointer h-9 px-4 font-medium text-xs gap-1.5 shrink-0"
          disabled={isPending}
        >
          Generate Key
        </Button>
      </div>
    </form>
  );
}

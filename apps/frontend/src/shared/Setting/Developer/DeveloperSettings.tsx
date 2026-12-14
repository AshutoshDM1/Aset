import { useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Key } from 'lucide-react';
import { toast } from 'sonner';
import { trpc } from '@/utils/trpc';
import { ApiKeysTable } from './ApiKeysTable';
import { CreateApiKeyForm } from './CreateApiKeyForm';
import {
  GeneratedKeyDialog,
  type GeneratedApiKeyCredentials,
} from './GeneratedKeyDialog';

export function DeveloperSettings() {
  const [name, setName] = useState('');
  const [folderId, setFolderId] = useState('');
  const [generatedKey, setGeneratedKey] =
    useState<GeneratedApiKeyCredentials | null>(null);

  const {
    data: apiKeys,
    refetch,
    isPending,
  } = useQuery(trpc.apiKey.list.queryOptions());
  const { data: folders } = useQuery(trpc.folder.listAll.queryOptions());

  const generateKey = useMutation({
    ...trpc.apiKey.create.mutationOptions(),
    onSuccess: (data) => {
      setGeneratedKey(data);
      refetch();
      setName('');
      setFolderId('');
      toast.success('API Key generated successfully');
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to generate API key');
    },
  });

  const deleteKey = useMutation({
    ...trpc.apiKey.delete.mutationOptions(),
    onSuccess: () => {
      refetch();
      toast.success('API Key revoked successfully');
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to revoke API key');
    },
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Please enter a key name');
      return;
    }
    generateKey.mutate({
      name: name.trim(),
      folderId: folderId || null,
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Key className="h-4.5 w-4.5 text-primary" />
          Developer SDK Setup
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Generate API keys to connect external servers programmatically using
          the ASET Node.js SDK.
        </p>
      </div>

      <CreateApiKeyForm
        name={name}
        onNameChange={setName}
        folderId={folderId}
        onFolderIdChange={setFolderId}
        folders={folders}
        isPending={generateKey.isPending}
        onSubmit={handleCreate}
      />

      <ApiKeysTable
        apiKeys={apiKeys}
        isPending={isPending}
        isDeleting={deleteKey.isPending}
        onDelete={(id) => deleteKey.mutate({ id })}
      />

      <GeneratedKeyDialog
        generatedKey={generatedKey}
        onClose={() => setGeneratedKey(null)}
      />
    </div>
  );
}

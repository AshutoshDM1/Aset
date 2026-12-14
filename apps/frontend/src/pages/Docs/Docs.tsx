import '@fontsource-variable/dm-sans';
import { useState } from 'react';
import { Check, Copy, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import Navbar from '@/shared/Navbar/Navbar';
import Footer from '@/shared/Footer/Footer';
import Section from '@/shared/Section/Section';
import ScrollSmoother from '@/shared/SmoothScroll/SmoothScroll';
import { CommandBox } from '@/components/ashutoshdm1/command-box';
import { CodeBlock } from './CodeBlock';

const NAV_SECTIONS = [
  { id: 'installation', label: 'Installation' },
  { id: 'quick-start', label: 'Quick Start' },
  { id: 'upload-file', label: 'Upload a File' },
  { id: 'list-files', label: 'List Files' },
  { id: 'api-reference', label: 'API Reference' },
  { id: 'security', label: 'Security' },
];

const INIT_CODE = `import { Aset } from 'aset-sdk';

const aset = new Aset({
  apiKey: process.env.ASET_API_KEY!,
  apiSecret: process.env.ASET_API_SECRET!,
  endpoint: 'https://api.aset.space', // Optional: defaults to http://localhost:5000
});`;

const ENV_CODE = `ASET_API_KEY=ast_pk_your_key_id
ASET_API_SECRET=ast_sk_your_secret_key`;

const UPLOAD_PATH_CODE = `const file = await aset.upload('./images/banner.png', {
  name: 'optimized-banner.png', // Optional: override filename
  folderId: 'your-folder-uuid',   // Optional: defaults to 'root'
});

console.log('File ID:', file.id);
console.log('Public URL:', file.url);
console.log('Size (MB):', file.sizeMb);`;

const UPLOAD_BUFFER_CODE = `const buffer = Buffer.from('Some text data');

const file = await aset.upload(buffer, {
  name: 'document.txt',
  contentType: 'text/plain',      // Recommended for raw Buffers
  folderId: 'your-folder-uuid',   // Optional: defaults to 'root'
});

console.log('Uploaded URL:', file.url);`;

const LIST_FILES_CODE = `const files = await aset.listFiles({
  folderId: 'your-folder-uuid', // Optional: defaults to 'root'
});

for (const file of files) {
  console.log(\`- \${file.name}: \${file.url} (\${file.sizeMb} MB)\`);
}`;

const AI_SDK_PROMPT = `Integrate the ASET Node.js SDK (\`aset-sdk\`) into my backend project.

1. Install the package:
   npm install aset-sdk   # or pnpm add aset-sdk / yarn add aset-sdk / bun add aset-sdk

2. Add credentials to server environment variables (Dashboard -> Settings -> Developer):
   ASET_API_KEY=ast_pk_your_key_id
   ASET_API_SECRET=ast_sk_your_secret_key

3. Initialize the client on the server only (never expose apiSecret in browser code):
${INIT_CODE}

4. Upload a file from a local path or Buffer:
${UPLOAD_PATH_CODE}

${UPLOAD_BUFFER_CODE}

5. List files in a folder (returns { id, name, url, sizeMb, starred, createdAt }):
${LIST_FILES_CODE}`;

interface FieldRow {
  name: string;
  type: string;
  required: string;
  description: string;
}

function ReferenceTable({ title, rows }: { title: string; rows: FieldRow[] }) {
  return (
    <div className="space-y-2.5">
      <h3 className="text-sm font-medium font-mono text-zinc-900 dark:text-zinc-100">
        {title}
      </h3>
      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-50 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
            <tr>
              <th className="px-4 py-2.5 font-medium">Property</th>
              <th className="px-4 py-2.5 font-medium">Type</th>
              <th className="px-4 py-2.5 font-medium">Required</th>
              <th className="px-4 py-2.5 font-medium">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {rows.map((row) => (
              <tr key={row.name}>
                <td className="px-4 py-2.5 font-mono text-xs text-zinc-900 dark:text-zinc-100">
                  {row.name}
                </td>
                <td className="px-4 py-2.5 font-mono text-xs text-violet-600 dark:text-violet-400">
                  {row.type}
                </td>
                <td className="px-4 py-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                  {row.required}
                </td>
                <td className="px-4 py-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                  {row.description}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const CLIENT_CONFIG_ROWS: FieldRow[] = [
  {
    name: 'apiKey',
    type: 'string',
    required: 'Yes',
    description: 'Public Key ID generated in Dashboard → Settings → Developer.',
  },
  {
    name: 'apiSecret',
    type: 'string',
    required: 'Yes',
    description: 'Private Secret Key used for HMAC-SHA256 request signing.',
  },
  {
    name: 'endpoint',
    type: 'string',
    required: 'No',
    description: 'Base API URL. Defaults to http://localhost:5000.',
  },
];

const UPLOAD_OPTION_ROWS: FieldRow[] = [
  {
    name: 'name',
    type: 'string',
    required: 'No',
    description:
      'Override the filename (defaults to basename or generated name).',
  },
  {
    name: 'folderId',
    type: 'string',
    required: 'No',
    description: "Target folder UUID. Defaults to 'root'.",
  },
  {
    name: 'contentType',
    type: 'string',
    required: 'No',
    description: 'MIME type (auto-detected from extension when omitted).',
  },
];

const FILE_RETURN_ROWS: FieldRow[] = [
  { name: 'id', type: 'string', required: '—', description: 'Unique file ID.' },
  {
    name: 'name',
    type: 'string',
    required: '—',
    description: 'Stored file name.',
  },
  {
    name: 'url',
    type: 'string',
    required: '—',
    description: 'Public file URL.',
  },
  {
    name: 'sizeMb',
    type: 'number',
    required: '—',
    description: 'File size in MB.',
  },
  {
    name: 'starred',
    type: 'boolean',
    required: '—',
    description: 'Starred state.',
  },
  {
    name: 'createdAt',
    type: 'string',
    required: '—',
    description: 'ISO creation timestamp.',
  },
];

export default function Docs() {
  const [promptCopied, setPromptCopied] = useState(false);

  const scrollToSection = (id: string) => {
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.replaceState(null, '', `#${id}`);
    }
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(AI_SDK_PROMPT);
      setPromptCopied(true);
      toast.success('AI prompt copied to clipboard');
      setTimeout(() => setPromptCopied(false), 1800);
    } catch {
      toast.error('Failed to copy prompt');
    }
  };

  return (
    <ScrollSmoother>
      <div className="bg-background min-h-screen text-foreground flex flex-col">
        <Navbar />

        <main className="flex-1 font-['DM_Sans_Variable',sans-serif]">
          <Section className="py-12 md:py-16">
            <div className="lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-12">
              {/* Minimal sticky jump navigation on desktop */}
              <aside className="hidden lg:block">
                <nav
                  aria-label="Documentation sections"
                  className="sticky top-10 space-y-1"
                >
                  <p className="text-xs font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-3">
                    On this page
                  </p>
                  {NAV_SECTIONS.map((sec) => (
                    <a
                      key={sec.id}
                      href={`#${sec.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        scrollToSection(sec.id);
                      }}
                      className="block py-1.5 text-sm text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors"
                    >
                      {sec.label}
                    </a>
                  ))}
                </nav>
              </aside>

              {/* Main static documentation content */}
              <article className="max-w-3xl space-y-12">
                <header className="space-y-3 border-b border-zinc-200 dark:border-zinc-800 pb-8">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-zinc-900 dark:text-white">
                      ASET Node.js SDK
                    </h1>
                    <button
                      type="button"
                      onClick={handleCopyPrompt}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border/60 bg-background hover:bg-muted/60 text-xs font-medium text-foreground transition-colors cursor-pointer shrink-0"
                    >
                      {promptCopied ? (
                        <>
                          <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5 text-muted-foreground" />
                          <span>Copy Prompt</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Official Node.js &amp; TypeScript SDK for uploading files
                    directly to ASET storage and listing folder contents from
                    your backend.
                  </p>
                </header>

                {/* 1. Installation */}
                <section id="installation" className="scroll-mt-8 space-y-4">
                  <h2 className="text-xl font-medium text-zinc-900 dark:text-white">
                    Installation
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Install{' '}
                    <code className="font-mono text-zinc-900 dark:text-zinc-200">
                      aset-sdk
                    </code>{' '}
                    using your package manager:
                  </p>

                  <CommandBox
                    packageManagers={['npm', 'pnpm', 'yarn', 'bun']}
                    defaultPackageManager="npm"
                    showHeader={false}
                    showPrompt
                    commands={{
                      npm: { runner: 'npm', command: 'npm install aset-sdk' },
                      pnpm: { runner: 'pnpm', command: 'pnpm add aset-sdk' },
                      yarn: { runner: 'yarn', command: 'yarn add aset-sdk' },
                      bun: { runner: 'bun', command: 'bun add aset-sdk' },
                    }}
                  />
                </section>

                {/* 2. Quick Start */}
                <section id="quick-start" className="scroll-mt-8 space-y-4">
                  <h2 className="text-xl font-medium text-zinc-900 dark:text-white">
                    Quick Start
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Generate an API key pair (
                    <code className="font-mono">keyId</code> and{' '}
                    <code className="font-mono">secretKey</code>) from{' '}
                    <span className="font-medium text-zinc-900 dark:text-zinc-200">
                      Dashboard → Settings → Developer
                    </span>
                    , then add them to your server environment variables:
                  </p>
                  <CodeBlock label=".env" code={ENV_CODE} />
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Initialize the <code className="font-mono">Aset</code>{' '}
                    client in your server code:
                  </p>
                  <CodeBlock label="aset.ts" code={INIT_CODE} />
                </section>

                {/* 3. Upload a File */}
                <section id="upload-file" className="scroll-mt-8 space-y-6">
                  <div className="space-y-2">
                    <h2 className="text-xl font-medium text-zinc-900 dark:text-white">
                      Upload a File
                    </h2>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      Use <code className="font-mono">aset.upload()</code> with
                      either a local file path or a raw Node.js{' '}
                      <code className="font-mono">Buffer</code>. The SDK
                      requests a presigned URL, uploads directly to storage, and
                      registers the file in ASET.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      From a local file path
                    </h3>
                    <CodeBlock label="upload-path.ts" code={UPLOAD_PATH_CODE} />
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      From a Buffer
                    </h3>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      Useful for in-memory files, Multer uploads, or Next.js API
                      routes.
                    </p>
                    <CodeBlock
                      label="upload-buffer.ts"
                      code={UPLOAD_BUFFER_CODE}
                    />
                  </div>
                </section>

                {/* 4. List Files */}
                <section id="list-files" className="scroll-mt-8 space-y-4">
                  <h2 className="text-xl font-medium text-zinc-900 dark:text-white">
                    List Files
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Retrieve active files in a specific folder or the root
                    directory:
                  </p>
                  <CodeBlock label="list-files.ts" code={LIST_FILES_CODE} />
                </section>

                {/* 5. API Reference */}
                <section id="api-reference" className="scroll-mt-8 space-y-6">
                  <h2 className="text-xl font-medium text-zinc-900 dark:text-white">
                    API Reference
                  </h2>
                  <ReferenceTable
                    title="AsetClientConfig"
                    rows={CLIENT_CONFIG_ROWS}
                  />
                  <ReferenceTable
                    title="UploadOptions"
                    rows={UPLOAD_OPTION_ROWS}
                  />
                  <ReferenceTable title="AsetFile" rows={FILE_RETURN_ROWS} />
                </section>

                {/* 6. Security */}
                <section id="security" className="scroll-mt-8">
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5 flex gap-3.5">
                    <ShieldAlert className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                    <div className="space-y-1.5">
                      <h2 className="text-sm font-medium text-zinc-900 dark:text-white">
                        Server-side only
                      </h2>
                      <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        Do not import or run{' '}
                        <code className="font-mono">aset-sdk</code> in
                        browser-side code (React client components, Vue, etc.).
                        Doing so exposes your{' '}
                        <code className="font-mono">apiSecret</code>. Always run
                        the SDK on a trusted backend and load credentials from
                        environment variables.
                      </p>
                    </div>
                  </div>
                </section>
              </article>
            </div>
          </Section>
        </main>

        <Footer />
      </div>
    </ScrollSmoother>
  );
}

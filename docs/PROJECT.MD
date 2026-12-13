# Aset — Comprehensive Project Documentation

> **Aset** is a full-stack, cloud-native file storage, media processing, and programmatic asset management platform built as a `pnpm` monorepo.

![Aset High-Level Design](./images/aset-hld.jpg)

---

## Table of Contents

1. [Overview & Capabilities](#1-overview--capabilities)
2. [Monorepo Structure](#2-monorepo-structure)
3. [System Architecture](#3-system-architecture)
4. [Applications & Packages](#4-applications--packages)
   - [Frontend (`apps/frontend`)](#41-frontend-appsfrontend)
   - [Core Backend (`apps/backend`)](#42-core-backend-appsbackend)
   - [Optix Media Microservice (`apps/optix`)](#43-optix-media-microservice-appsoptix)
   - [Node.js Client SDK (`apps/sdk`)](#44-nodejs-client-sdk-appssdk)
   - [Web App Scaffold (`apps/aset-web`)](#45-web-app-scaffold-appsaset-web)
   - [Shared API Types (`packages/api`)](#46-shared-api-types-packagesapi)
5. [Database Schema (PostgreSQL / Prisma 7)](#5-database-schema-postgresql--prisma-7)
6. [API Reference](#6-api-reference)
   - [tRPC Routers (`/trpc`)](#61-trpc-routers-trpc)
   - [SDK REST Endpoints (`/api/sdk`)](#62-sdk-rest-endpoints-apisdk)
   - [Optix HTTP Endpoints & Internal Webhooks](#63-optix-http-endpoints--internal-webhooks)
   - [Clerk Webhook (`/webhooks/clerk`)](#64-clerk-webhook-webhooksclerk)
7. [Core Workflows & Data Flows](#7-core-workflows--data-flows)
8. [Storage Plans, Quotas, Billing & Background Jobs](#8-storage-plans-quotas-billing--background-jobs)
9. [Security Model](#9-security-model)
10. [Environment Variables Reference](#10-environment-variables-reference)
11. [Local Development, Build & Deployment](#11-local-development-build--deployment)

---

## 1. Overview & Capabilities

Aset combines a Google Drive–style personal and collaborative workspace with asynchronous media processing, on-demand WebP image optimization, and an HMAC-signed developer SDK backed by Cloudflare R2 object storage and PostgreSQL.

### Key Capabilities

- **Authentication & User Lifecycle**: Managed via **Clerk** (`@clerk/react`, `@clerk/express`) with Svix-verified webhooks (`user.created`, `user.updated`, `user.deleted`) that provision users and storage quotas automatically.
- **Hierarchical File & Folder Management**: Nested folders (`FolderTree`), drag-and-drop viewport uploads, folder structure preservation, client-side ZIP inspection/extraction (`jszip`), starring, soft-delete Trash with restore/permanent purge, moving, renaming, and bulk multi-select operations.
- **Direct-to-Cloud Storage**: Browser clients and the Node.js SDK upload directly to **Cloudflare R2** via short-lived S3 presigned `PUT` URLs (`300s` TTL), keeping binary payloads off the Node.js API server.
- **Folder Collaboration & Public Links**: Per-email folder invites (`Viewer` or `Editor` upload permission) with in-app notifications, plus configurable public link access (`isPublic`, `publicCanUpload`, `showOwnerName`, `showOwnerEmail`).
- **Rich File Previews & Custom Media Player**:
  - **Images**: Zoom, pan, 90° rotation, metadata details, sibling carousel navigation, and one-click WebP compression via Optix.
  - **Videos**: Custom player with synchronized secondary audio tracks (`<audio>` drift-corrected every 500ms), pre-fetched WebVTT subtitles, resume position persistence (`localStorage`), double-tap seek gestures, screen lock, 90° rotation, and keyboard shortcuts.
  - **PDFs**: `react-pdf` viewer with single-page and continuous vertical scroll modes, zoom/rotation, and readability adjustment.
  - **Code & Text**: Syntax/monospaced viewer with line numbers, word wrap, font-size switching, and clipboard copy.
- **Asynchronous Media Processing (`Optix` Go Microservice)**:
  - Redis-backed worker pools (`BLPop`) that extract multi-language WebVTT subtitle tracks and secondary AAC `.m4a` audio tracks from uploaded videos (`.mkv`, `.mp4`, `.mov`, `.webm`) using `ffmpeg`/`ffprobe`.
  - Automated `150px`-wide WebP thumbnail generation for images, videos, and PDFs (`pdftoppm` + `ffmpeg` + Go bilinear scaling).
  - Synchronous on-demand image compression (`POST /compress`) converting JPEG/PNG/WebP assets to WebP and reconciling R2 objects and database storage usage atomically.
- **Programmatic Developer SDK (`aset-sdk`)**: Encrypted API key management in Settings (`ast_pk_...` / `ast_sk_...`), optional folder-scoped restrictions, and HMAC-SHA256 request signing.
- **Analytics Dashboard**: Upload/download time-series charts (`7`–`90` day windows), file type breakdown, storage distribution by category, recent activity feed, and top downloaded files.

---

## 2. Monorepo Structure

Managed with **pnpm workspaces** (`pnpm@10.33.0`, configured in `pnpm-workspace.yaml` with `apps/*` and `packages/*`):

```text
Aset/
├── .air.toml                        # Air hot-reload config for Go Optix service
├── .github/workflows/deploy.yml     # GitHub Actions CI/CD -> DigitalOcean backend deploy
├── .husky/pre-commit                # Runs Prettier formatting and stages changes
├── eslint.config.mjs                # Root ESLint flat config (backend, frontend, packages/api)
├── package.json                     # Workspace scripts & root devDependencies
├── pnpm-workspace.yaml              # Workspace packages & allowBuilds config
├── tsconfig.base.json               # Shared TypeScript compiler baseline
├── vercel.json                      # Root Vercel build configuration for frontend
├── docs/
│   ├── PROJECT.MD                   # Project architecture & technical documentation
│   └── images/aset-hld.jpg          # High-level architecture diagram
├── packages/
│   └── api/                         # @aset/api — exports AppRouter type for frontend tRPC
└── apps/
    ├── frontend/                    # aset-frontend — React 19 + Vite + tRPC + Clerk SPA
    ├── backend/                     # aset-backend — Express 5 + tRPC 11 + Prisma 7 + R2 + Redis
    ├── optix/                       # optix — Go 1.26.3 + Gin media worker & compression service
    ├── sdk/                         # aset-sdk — Official Node.js HMAC-authenticated SDK
    └── aset-web/                    # aset-web — Next.js 16.2.9 starter scaffold
```

---

## 3. System Architecture

```mermaid
flowchart LR
  subgraph Clients["Client Layer"]
    FE["apps/frontend (React 19 / Vite)"]
    SDK["apps/sdk (Node.js SDK)"]
  end

  subgraph Auth["Identity"]
    Clerk["Clerk Auth & Svix Webhooks"]
  end

  subgraph Compute["Compute & Queues"]
    BE["apps/backend (Express 5 + tRPC v11)"]
    Redis[("Redis Lists: aset:media_tasks / aset:thumbnail_tasks")]
    Optix["apps/optix (Go Gin API + Worker Pool)"]
  end

  subgraph Data["Persistence & Object Storage"]
    PG[("PostgreSQL (Prisma 7 / Neon)")]
    R2[("Cloudflare R2 (S3-Compatible)")]
  end

  FE -- "tRPC (Clerk JWT)" --> BE
  FE -- "POST /compress" --> Optix
  FE -- "Direct PUT (Presigned URL)" --> R2
  SDK -- "HMAC-SHA256 REST (/api/sdk/*)" --> BE
  SDK -- "Direct PUT (Presigned URL)" --> R2
  Clerk -- "POST /webhooks/clerk" --> BE
  BE -- "Prisma PG Adapter" --> PG
  BE -- "Presign / Upload / Delete" --> R2
  BE -- "RPUSH Job Payloads" --> Redis
  Redis -- "BLPop (2 media + 4 thumb workers)" --> Optix
  Optix -- "Download Source / Upload WebP, VTT, M4A" --> R2
  Optix -- "POST /api/optix/* (X-Optix-Secret)" --> BE
```

### Runtime Ports & Defaults

| Component                      | Stack                           | Default Port | Entry Point                      |
| ------------------------------ | ------------------------------- | ------------ | -------------------------------- |
| **Frontend (`aset-frontend`)** | React 19, Vite 8, TypeScript    | `5173`       | `apps/frontend/src/main.tsx`     |
| **Backend (`aset-backend`)**   | Node.js 20+, Express 5, tRPC 11 | `5000`       | `apps/backend/src/index.ts`      |
| **Optix (`optix`)**            | Go 1.26.3, Gin, go-redis        | `5001`       | `apps/optix/cmd/server/main.go`  |
| **Web Scaffold (`aset-web`)**  | Next.js 16.2.9, React 19        | `3000`       | `apps/aset-web/src/app/page.tsx` |

---

## 4. Applications & Packages

### 4.1 Frontend (`apps/frontend`)

A TypeScript React 19 single-page application bundled with Vite and styled with **Tailwind CSS v4** (`@tailwindcss/vite`), **shadcn/ui**, and **Radix UI**.

- **Core Libraries**:
  - `@trpc/client`, `@trpc/tanstack-react-query`, `@tanstack/react-query` — Type-safe API queries and batched HTTP requests (`httpBatchLink` to `${VITE_API_URL}/trpc` injecting Clerk session tokens via `getToken()`).
  - `react-router` (`v7.13.2`) — Client routing with `RequireDashboardAccess` guard checking Clerk auth state and `publicMetadata.has_signed_up`.
  - `zustand` (`v5.0.13`) — Modular client state:
    - `uploadStore`: upload modal open/minimized state, file queue, progress percentages, `AbortController` map for per-file/bulk cancellation, and folder structure persistence toggle.
    - `selectionStore`: multi-select IDs for folders and files (`BulkActionBar`).
    - `searchStore`: global search modal state.
    - `settingStore`: active settings tab (`profile`, `storage`, `developer`, `decoding`) and storage sub-view (`overview`, `plans`).
    - `billingStore`: billing modal state, selected plan, and monthly/yearly cycle.
  - `ViewModeContext`: Persists `viewMode` (`grid` | `table`), `sortField` (`name` | `createdAt` | `size`), and `sortOrder` (`asc` | `desc`) in `localStorage`, applying natural alphanumeric sorting (`localeCompare(..., { numeric: true })`).
  - **Animations & Visualization**: `motion`, `gsap` (`@gsap/react`), `lenis` smooth scroll, `recharts` analytics charts, `react-pdf` document rendering, `next-themes` dark/light mode, and `sonner` toast notifications.
  - **Client Upload Pipeline (`UploadDailog.tsx` / `FileListPanel.tsx`)**: Supports drag-and-drop directory trees (`webkitGetAsEntry`), directory selection (`webkitdirectory`), client-side ZIP extraction (`jszip`), per-file XHR `PUT` progress with `AbortController` cancellation, and automatic disabling of batch video decoding when more than `5` videos or over `6 GB` of video are queued in one upload.

- **Routes (`apps/frontend/src/App.tsx`)**:
  - `/` — Marketing landing page (`Herosection`, `UnlimitedIntegrations`, `Feature`, `Workflow`, `BentoGrid`, `Pricing`, `Faq`, `CTA`).
  - `/sign-in` — Clerk sign-in page.
  - Protected routes (wrapped in `RequireDashboardAccess`):
    - `/dashboard` — Analytics dashboard (`DashboardStats` or `GetStarted` onboarding if 0 folders).
    - `/dashboard/my-files` — Top-level personal folders.
    - `/dashboard/folder/:folderId` — Folder explorer with `FolderDropZone`, subfolders, files, and sharing privacy metadata.
    - `/dashboard/shared` — Folders shared with the signed-in user's email.
    - `/dashboard/recent` — 20 most recent non-trashed files.
    - `/dashboard/starred` — Starred folders and files.
    - `/dashboard/trash` — Soft-deleted folders and files with restore and permanent deletion.
    - `/pricing` — Standalone pricing page.
    - `/billing` — Redirect route that opens the global `BillingDailog` with `plan` and `cycle` query params.

### 4.2 Core Backend (`apps/backend`)

An Express 5 + tRPC v11 API server compiled with `esbuild` (`dist/index.js`) for production.

- **Key Responsibilities**:
  - **tRPC Context (`src/context.ts`)**: Calls `verifyAuth(req)` (`src/middleware/clerk-auth.ts`) to read Clerk session auth via `getAuth(req)` and resolve user email (checking session claims `email` / `primary_email_address`, falling back to `clerkClient.users.getUser(userId)`).
  - **Storage Integration (`src/utils/r2.ts`)**: Uses `@aws-sdk/client-s3` (`region: 'auto'`, `forcePathStyle: true`) and `@aws-sdk/s3-request-presigner` for Cloudflare R2 presigned `PUT`/`GET` URLs (`expiresIn: 300`), direct object upload/deletion, and sanitized object keys (`<userId>/<folderId>/<uuid>-<sanitizedFileName>`).
  - **Queue Producer (`src/utils/mediaQueue.ts`)**: Lazy-initialized `ioredis` client (supports `rediss://` TLS) pushing JSON `MediaJobPayload` jobs via `RPUSH` to `aset:media_tasks` and `aset:thumbnail_tasks`.
  - **Cryptography (`src/utils/crypto.ts`)**: Encrypts and decrypts SDK secrets (`ApiKey.secretHash`) using **AES-256-CBC** (`IV:ciphertext` hex format) keyed by `API_KEY_ENCRYPTION_KEY`.
  - **Legacy Module Note**: `src/utils/mediaProcessor.ts` contains an earlier in-process `ffmpeg-static`/`ffprobe-static` video track extraction helper (`processVideoTracks`), which is not invoked by active routes; extraction is now handled asynchronously by the Go `optix` service.
  - **Database Seeding (`src/seed/`)**:
    - `seed.ts`: Upserts promo coupons (`FREE100` 100%, `WELCOME50` 50%, `SAVE20` 20%, `OFFER30` 30%, `SPECIAL90` 90%).
    - `resetUserStroage.ts`: Utility script to reset all `UserStorage` records to the `free` 5 GB (`5120` MB) plan.

### 4.3 Optix Media Microservice (`apps/optix`)

A standalone **Go 1.26.3** microservice powered by **Gin** (`github.com/gin-gonic/gin`), **go-redis/v9**, **AWS SDK for Go v2**, and a CGO-free WebP encoder (`github.com/deepteams/webp`).

- **HTTP API (`cmd/server/main.go`, `handlers/`)**:
  - `GET /`: Diagnostics and health check returning uptime, Go version, CPU count, active goroutine count, memory stats, and codec info.
  - `POST /compress`: On-demand image optimization endpoint. Fetches an image from a URL, decodes JPEG/PNG/WebP, encodes to lossy WebP (`Quality: 80`, `Method: 4`), Base64-encodes the result, and posts it to the backend's `/api/optix/update-file` callback.
- **Background Worker Pools (`utils/worker.go`, `utils/thumbnail.go`)**:
  - Started via `utils.StartWorkerPool(ctx, redisURL, 2)` on startup with buffered channels (`100` capacity each):
    1. **Media Extraction Workers (`2` goroutines)** consuming `aset:media_tasks` via `BLPop`:
       - Downloads video from R2 to a temporary directory.
       - Runs `ffprobe` (`-show_entries stream=index,codec_type,codec_name:stream_tags=language,title -of json`).
       - Extracts all subtitle streams to `.vtt` (`ffmpeg -map 0:s:<idx>`).
       - Extracts secondary audio streams (`audioIndex > 0`, skipping the native primary track `0`) and transcodes to AAC `.m4a` (`ffmpeg -map 0:a:<idx> -c:a aac`).
       - Uploads extracted tracks to R2 under `<ownerId>/<folderId>/extracted/subtitles/<uuid>.vtt` and `<ownerId>/<folderId>/extracted/audio/<uuid>.m4a`.
       - Sends results, counts, and `durationMs` to backend `POST /api/optix/register-tracks`.
    2. **Thumbnail Workers (`4` goroutines = `concurrency * 2`)** consuming `aset:thumbnail_tasks` via `BLPop`:
       - Downloads source file from R2 and branches by extension:
         - `.pdf`: Renders page 1 at `150px` width using `pdftoppm -png -f 1 -l 1 -scale-to-x 150 -scale-to-y -1 -singlefile`, then encodes to WebP.
         - `.mp4`, `.mkv`, `.mov`, `.webm`: Captures frame at `00:00:10` scaled to `150px` width via `ffmpeg`, then encodes to WebP.
         - `.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`: Decodes in Go, bilinearly downscales to `150px` width (`golang.org/x/image/draw`), and encodes directly to WebP (`Quality: 80`, `Method: 4`).
       - Uploads thumbnail to `<ownerId>/<folderId>/extracted/thumbnails/<uuid>.webp` and notifies backend `POST /api/optix/register-thumbnail`.
- **Docker Runtime (`apps/optix/Dockerfile`)**: Two-stage Alpine build (`golang:1.26.3-alpine` -> `alpine:3.20`) with `ffmpeg`, `poppler-utils`, and `ca-certificates`.

### 4.4 Node.js Client SDK (`apps/sdk`)

Published as `aset-sdk` (`v1.1.0`, CommonJS build via `tsc` in `apps/sdk/src/index.ts`), designed for **server-side** Node.js usage.

- **Constructor**: `new Aset({ apiKey, apiSecret, endpoint? })` (default endpoint: `http://localhost:5000`).
- **Methods**:
  - `upload(fileInput: string | Buffer, options?: { name?: string; folderId?: string; contentType?: string }): Promise<AsetFile>`
    - Reads file from disk or accepts a raw `Buffer`, infers MIME type for common formats (`.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg`, `.pdf`, `.txt`, `.json`, fallback `application/octet-stream`), requests a presigned URL (`POST /api/sdk/presign-upload`), performs a direct `PUT` to R2, and registers metadata (`POST /api/sdk/register-file`).
  - `listFiles(options?: { folderId?: string }): Promise<AsetFile[]>`
    - Queries `GET /api/sdk/list-files` (defaults `folderId` to `'root'`).

### 4.5 Web App Scaffold (`apps/aset-web`)

A Next.js `16.2.9` (App Router, React `19.2.4`, Tailwind CSS v4, `shadcn` button primitive, `babel-plugin-react-compiler`) starter application. Currently contains default Next.js boilerplate in `src/app/page.tsx` and `src/app/layout.tsx`.

### 4.6 Shared API Types (`packages/api`)

Workspace package `@aset/api` exporting `type { AppRouter }` directly from `apps/backend/src/appRouter.ts`, giving `apps/frontend` end-to-end type inference across all tRPC queries and mutations without code generation. _(Note: root `tsconfig.base.json` also lists a `@repo/api-types/_`path alias, while the active workspace package is`@aset/api`.)\*

---

## 5. Database Schema (PostgreSQL / Prisma 7)

Configured in `apps/backend/prisma/schema.prisma` using Prisma 7's `prisma-client` generator (outputting to `apps/backend/src/generated/prisma`) and `@prisma/adapter-pg`.

| Model               | Primary Key               | Key Fields & Relations                                                                                                                                                                                                                                               | Indexes / Constraints                                                    |
| ------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| **`User`**          | `id` (`String`, Clerk ID) | `email` (`unique`), `name?`, relations to `Folder[]`, `File[]`, `UserStorage?`, `Notification[]`, `ApiKey[]`                                                                                                                                                         | `email` unique                                                           |
| **`UserStorage`**   | `id` (`Int`, autoinc)     | `userId` (`unique`, cascade delete), `totalStorage` (`Float`, MB), `usedStorage` (`Float`, MB), `plan` (`free` \| `trial` \| `pro` \| `business`), `trialExpiresAt?`, `hasUsedTrial` (`Boolean`)                                                                     | `@@index([userId])`                                                      |
| **`Folder`**        | `id` (`UUID`)             | `name`, `ownerId` (cascade), `parentId?` (self-relation `FolderTree`, cascade), `starred`, `trashed`, `isPublic`, `publicCanUpload`, `showOwnerName` (`true`), `showOwnerEmail` (`true`), `shares`, `apiKeys`, `files`                                               | `@@index([ownerId])`, `@@index([parentId])`                              |
| **`FolderShare`**   | `id` (`UUID`)             | `folderId` (cascade), `email`, `canUpload` (`Boolean`), `createdAt`                                                                                                                                                                                                  | `@@unique([folderId, email])`, `@@index([folderId])`, `@@index([email])` |
| **`File`**          | `id` (`UUID`)             | `name`, `s3Url`, `sizeMb` (`Float`), `ownerId` (cascade), `folderId?` (cascade), `starred`, `trashed`, `processingStatus?` (`processing` \| `completed` \| `failed` \| `null`), `decodingEnabled` (`true`), `thumbnailUrl?`, `downloads`, `subtitles`, `audioTracks` | `@@index([ownerId])`, `@@index([folderId])`                              |
| **`SubtitleTrack`** | `id` (`UUID`)             | `fileId` (cascade), `label`, `language`, `s3Url`                                                                                                                                                                                                                     | `@@index([fileId])`                                                      |
| **`AudioTrack`**    | `id` (`UUID`)             | `fileId` (cascade), `label`, `language`, `s3Url`                                                                                                                                                                                                                     | `@@index([fileId])`                                                      |
| **`FileDownload`**  | `id` (`UUID`)             | `fileId` (cascade), `userId`, `downloadedAt`                                                                                                                                                                                                                         | `@@index([fileId])`, `@@index([userId])`                                 |
| **`Notification`**  | `id` (`UUID`)             | `userId` (cascade), `title`, `message`, `read` (`false`), `createdAt`                                                                                                                                                                                                | `@@index([userId])`                                                      |
| **`ApiKey`**        | `id` (`UUID`)             | `name`, `keyId` (`unique`), `secretHash` (AES-256-CBC), `userId` (cascade), `folderId?` (`SetNull` on folder delete)                                                                                                                                                 | `@@index([keyId])`, `@@index([userId])`                                  |
| **`Coupon`**        | `id` (`UUID`)             | `code` (`unique`), `discountPercent` (`100`), `active` (`true`)                                                                                                                                                                                                      | `code` unique                                                            |
| **`DecodingJob`**   | `id` (`UUID`)             | `fileId`, `fileName`, `fileSizeMb`, `status` (`completed` \| `failed`), `durationMs`, `audioTracksCount`, `subtitleTracksCount`, `startedAt`, `completedAt`, `ownerId`                                                                                               | `@@index([ownerId])`                                                     |

---

## 6. API Reference

### 6.1 tRPC Routers (`/trpc`)

Mounted in `apps/backend/src/appRouter.ts`. All procedures require Clerk authentication (`protectedProcedure`) unless marked `publicProcedure`.

| Router             | Procedure                                            | Type                 | Purpose & Notes                                                                                                                                                                                     |
| ------------------ | ---------------------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`health`**       | `check`                                              | `query` (public)     | Returns `{ message: 'Server is running', status: 'ok' }`.                                                                                                                                           |
| **`pricing`**      | `getPlans`                                           | `query` (public)     | Returns `PRICING_PLANS` array from `pricing.config.ts`.                                                                                                                                             |
| **`user`**         | `me`                                                 | `query`              | Returns current `User` + `storage` enriched with `maxFileUploadSize` and `videoDecodingEnabled` (`plan !== 'free'`).                                                                                |
| **`user`**         | `activateTrial`                                      | `mutation`           | Grants 15-day `trial` (`20 GB`) if `hasUsedTrial` is false.                                                                                                                                         |
| **`user`**         | `updateStorageLimit`                                 | `mutation`           | Switches user plan (`free` \| `trial` \| `pro` \| `business`) and updates storage quota.                                                                                                            |
| **`folder`**       | `getById`                                            | `query`              | Fetches folder metadata if owner, shared collaborator, or `isPublic`; resolves `canUpload` and privacy-filtered owner info.                                                                         |
| **`folder`**       | `list`                                               | `query`              | Lists root folders (`parentId: null`) for owner, or child folders of `parentId` when authorized.                                                                                                    |
| **`folder`**       | `listAll`                                            | `query`              | Returns all non-trashed owned folders (`id`, `name`, `parentId`) for breadcrumbs, move dialogs, and API key scoping.                                                                                |
| **`folder`**       | `listShared`                                         | `query`              | Lists non-trashed folders shared with user's email, including computed size and owner identity per privacy flags.                                                                                   |
| **`folder`**       | `getStarred` / `getTrash`                            | `query`              | Lists owner's starred or trashed folders.                                                                                                                                                           |
| **`folder`**       | `search`                                             | `query`              | Case-insensitive search across owned folders, shared folders, and owned non-trashed files.                                                                                                          |
| **`folder`**       | `getShareSettings`                                   | `query`              | Owner-only retrieval of `isPublic`, `publicCanUpload`, `showOwnerName`, `showOwnerEmail`, and `shares`.                                                                                             |
| **`folder`**       | `create` / `getOrCreate`                             | `mutation`           | Creates folder (verifying parent ownership) or returns existing non-trashed match for nested upload trees.                                                                                          |
| **`folder`**       | `rename` / `move` / `moveMany`                       | `mutation`           | Renames or moves folders; `move` / `moveMany` recursively prevent moving a folder into itself or a descendant.                                                                                      |
| **`folder`**       | `toggleStar` / `toggleStarMany`                      | `mutation`           | Stars/unstars owned folders.                                                                                                                                                                        |
| **`folder`**       | `toggleTrash` / `toggleTrashMany`                    | `mutation`           | Soft-deletes/restores owned folders.                                                                                                                                                                |
| **`folder`**       | `deletePermanently` / `deleteManyPermanently`        | `mutation`           | Recursively collects descendant folder IDs, deletes contained file objects from R2, decrements `usedStorage`, and cascades DB delete.                                                               |
| **`folder`**       | `updateShareSettings`                                | `mutation`           | Updates public link and owner identity visibility settings.                                                                                                                                         |
| **`folder`**       | `addShare` / `removeShare`                           | `mutation`           | Upserts/removes `FolderShare` by email; creates a `Notification` if recipient has a registered `User` account.                                                                                      |
| **`file`**         | `listByFolder`                                       | `query`              | Lists non-trashed files in `folderId` if owner, shared, or public; resolves public URLs and thumbnail URLs.                                                                                         |
| **`file`**         | `getRecent`                                          | `query`              | Returns 20 most recently created non-trashed owned files.                                                                                                                                           |
| **`file`**         | `getStarred` / `getTrash`                            | `query`              | Lists owned starred or trashed files.                                                                                                                                                               |
| **`file`**         | `getMediaTracks`                                     | `query`              | Returns extracted `subtitles` (`.vtt`) and secondary `audioTracks` (`.m4a`) URLs for a file.                                                                                                        |
| **`file`**         | `getProcessingFiles`                                 | `query`              | Returns owner's non-trashed files currently in `processingStatus: 'processing'`.                                                                                                                    |
| **`file`**         | `getDecodingHistory`                                 | `query`              | Returns `DecodingJob` audit records for the current user ordered by `completedAt` desc.                                                                                                             |
| **`file`**         | `presignUpload`                                      | `mutation`           | Checks folder upload permission, plan max file size, and available quota; returns 300s presigned R2 `PUT` URL + `objectKey`.                                                                        |
| **`file`**         | `create`                                             | `mutation`           | Verifies folder upload permission and `<userId>/<folderId>/` object key prefix, creates `File`, increments `usedStorage`, and enqueues Redis media/thumbnail jobs.                                  |
| **`file`**         | `getDownloadUrl`                                     | `mutation`           | Checks file/folder read access, generates 300s presigned `GET` URL with `Content-Disposition: attachment`, and logs `FileDownload`.                                                                 |
| **`file`**         | `rename` / `move` / `moveMany`                       | `mutation`           | Renames or moves owned files across folders.                                                                                                                                                        |
| **`file`**         | `toggleStar` / `toggleStarMany`                      | `mutation`           | Stars/unstars owned files.                                                                                                                                                                          |
| **`file`**         | `toggleTrash` / `toggleTrashMany`                    | `mutation`           | Soft-deletes/restores owned files.                                                                                                                                                                  |
| **`file`**         | `deletePermanently` / `deleteManyPermanently`        | `mutation`           | Deletes original R2 object + thumbnail + subtitle tracks + audio tracks, deletes DB records, and decrements `usedStorage`.                                                                          |
| **`stats`**        | `getDashboardStats`                                  | `query`              | Computes overview counts + 7-day vs previous 7-day trends, category storage slices, file type counts, `rangeDays` (`1`–`90`) upload/download series, recent activities, and top 4 downloaded files. |
| **`notification`** | `list`, `unreadCount`, `markAllAsRead`, `markAsRead` | `query` / `mutation` | Manages user notifications (latest 50).                                                                                                                                                             |
| **`apiKey`**       | `list`, `create`, `delete`                           | `query` / `mutation` | Lists keys (without secrets), generates `ast_pk_*` / `ast_sk_*` pair (returns plaintext secret once), and revokes keys.                                                                             |
| **`coupon`**       | `validate`                                           | `query`              | Validates active promo codes (case-insensitive, trimmed).                                                                                                                                           |

### 6.2 SDK REST Endpoints (`/api/sdk`)

Implemented in `apps/backend/src/routers/sdk.ts`, authenticated via `authenticateSdk` HMAC-SHA256 middleware.

- **`POST /api/sdk/presign-upload`**
  - Body: `{ fileName, contentType?, sizeMb, folderId? }`
  - Validates folder restriction (if `ApiKey.folderId` is set), available storage quota, and per-plan upload size cap.
  - Returns: `{ uploadUrl, objectKey, publicUrl }`.
- **`POST /api/sdk/register-file`**
  - Body: `{ name, objectKey, sizeMb, folderId? }`
  - Validates `objectKey` starts with `<userId>/<targetFolderId>/`. Creates `File` (`folderId: null` if `'root'`) and increments `UserStorage.usedStorage` transactionally.
  - Returns: `{ id, name, url, sizeMb, createdAt }`.
- **`GET /api/sdk/list-files`**
  - Query: `?folderId=<uuid|root>`
  - Enforces key folder restriction if configured and returns non-trashed files: `{ files: [{ id, name, url, sizeMb, starred, createdAt }] }`.

### 6.3 Optix HTTP Endpoints & Internal Webhooks

**Optix Public/Client Endpoints (`apps/optix`)**:

- **`GET /`**: Service health & runtime telemetry JSON.
- **`POST /compress`**: Body `{ url, fileId, fileName }`. Downloads image, converts to lossy WebP (`Quality: 80`, `Method: 4`), posts to backend `/api/optix/update-file`, and returns `{ id, name, url, oldSize, newSize, savedPercent, message }`.

**Backend Internal Callbacks (`apps/backend/src/webhooks/optix.ts`)** — Protected by `X-Optix-Secret` header:

- **`POST /api/optix/update-file`**: Decodes `webpBase64`, uploads `<fileName>.webp` to R2, deletes old R2 object, updates `File` (`name`, `s3Url`, `sizeMb`) and adjusts `UserStorage.usedStorage` by `newSizeMb - oldSizeMb` in a transaction.
- **`POST /api/optix/register-tracks`**: Updates `File.processingStatus` (`completed` | `failed`), creates a `DecodingJob` history row, clears previous `SubtitleTrack`/`AudioTrack` rows for `fileId`, and batch-inserts new tracks when `status === 'completed'`.
- **`POST /api/optix/register-thumbnail`**: Updates `File.thumbnailUrl` with the generated WebP thumbnail URL.

### 6.4 Clerk Webhook (`/webhooks/clerk`)

Implemented in `apps/backend/src/webhooks/clerk.ts`, verified using **Svix** (`CLERK_WEBHOOK_SECRET`) over raw request bytes (`express.raw({ type: 'application/json' })`):

- `user.created`: Upserts `User` and initializes `UserStorage` on the `'free'` plan (`starterStorageMb` from `PRICING_PLANS`, fallback `5120` MB).
- `user.updated`: Updates user `email` and `name`.
- `user.deleted`: Deletes `User` record (cascading storage, folders, files, notifications, and API keys).

---

## 7. Core Workflows & Data Flows

### 7.1 Direct-to-R2 Upload & Async Optix Processing

```mermaid
sequenceDiagram
  participant Client as Frontend / SDK
  participant API as Backend (/trpc or /api/sdk)
  participant R2 as Cloudflare R2
  participant Redis as Redis Queue
  participant Optix as Optix Go Workers
  participant DB as PostgreSQL

  Client->>API: 1. presignUpload (fileName, sizeMb, folderId)
  API->>DB: Verify permissions, max upload size & quota
  API-->>Client: presigned PUT URL + objectKey
  Client->>R2: 2. HTTP PUT binary payload (direct)
  Client->>API: 3. file.create / register-file (objectKey, sizeMb)
  API->>DB: Transaction: insert File + increment usedStorage
  opt Video (.mkv/.mp4/.mov/.webm) & paid/trial plan & decodingEnabled
    API->>Redis: RPUSH aset:media_tasks
  end
  opt Image / PDF / Video
    API->>Redis: RPUSH aset:thumbnail_tasks
  end
  Redis->>Optix: BLPop job payloads
  Optix->>R2: Download source media & upload VTT / M4A / WebP thumbnail
  Optix->>API: POST /api/optix/register-tracks & /register-thumbnail
  API->>DB: Update File, DecodingJob, SubtitleTrack, AudioTrack
```

### 7.2 On-Demand Image Compression Flow

1. User opens an image in `ImagePreview` (`apps/frontend`) and clicks **Optimize** in `ImageFloatingToolbar`.
2. `useOptimizeImage` sends `POST ${VITE_OPTIX_URL}/compress` with `{ url, fileId, fileName }`.
3. Optix fetches the image server-side, decodes it, encodes lossy WebP (`Quality: 80`, `Method: 4`), renames the extension to `.webp`, and Base64-encodes the payload.
4. Optix sends `POST ${BACKEND_URL}/api/optix/update-file` authenticated via `X-Optix-Secret`.
5. Backend uploads the WebP buffer to R2, deletes the original R2 object, atomically updates `File` (`name`, `s3Url`, `sizeMb`) and adjusts `UserStorage.usedStorage` (`newSizeMb - oldSizeMb`), and returns the updated public URL.
6. Frontend displays the savings banner (`savedPercent`, KB saved) and refreshes the folder file list.

### 7.3 Programmatic SDK HMAC-SHA256 Signing

Both `apps/sdk/src/index.ts` and `apps/backend/src/routers/sdk.ts` build an identical canonical signature string:

1. `canonicalize(obj)`: If `obj` is a non-empty object, sort top-level keys alphabetically and serialize with `JSON.stringify`; otherwise `''`.
2. Canonical string format (`\n`-delimited):
   ```text
   <METHOD>
   <FULL_ROUTE_PATH>
   <TIMESTAMP_MS>
   <CANONICAL_QUERY>
   <CANONICAL_BODY>
   ```
   _(For `GET` requests, `<CANONICAL_BODY>` is `''`.)_
3. Signature: `HMAC-SHA256(rawSecret, canonicalString)` hex-encoded.
4. Request headers:
   - `x-aset-key`: Public key ID (`ast_pk_...`)
   - `x-aset-timestamp`: Unix timestamp in milliseconds (validated within a **±5 minute** sliding window)
   - `x-aset-signature`: Hex HMAC digest verified via `crypto.timingSafeEqual` against the decrypted `ApiKey.secretHash`.

---

## 8. Storage Plans, Quotas, Billing & Background Jobs

### Pricing Tiers (`apps/backend/src/config/pricing.config.ts`)

| Plan                            | `storageMb`       | Advertised Storage  | Max Upload Size (`maxFileUploadSize`) | Monthly / Yearly Price (USD) | Video Decoding               |
| ------------------------------- | ----------------- | ------------------- | ------------------------------------- | ---------------------------- | ---------------------------- |
| **Starter plan** (`free`)       | `1024` (1 GB)     | `1 GB secure`       | `200 MB`                              | `$0`                         | Disabled (`plan === 'free'`) |
| **15-day Free Trial** (`trial`) | `20480` (20 GB)   | `20 GB high-speed`  | `2048 MB` (2 GB)                      | `$0` (15 days, one-time)     | Enabled                      |
| **Pro plan** (`pro`)            | `512000` (500 GB) | `500 GB high-speed` | `2048 MB` (2 GB)                      | `$5 / mo` or `$50 / yr`      | Enabled                      |
| **Business plan** (`business`)  | `1048576` (1 TB)  | `1 TB premium`      | `10024 MB` (~9.8 GB)                  | `$20 / mo` or `$192 / yr`    | Enabled                      |

> **Implementation Notes**:
>
> - Several fallback defaults and maintenance helpers (`cleaner.ts`, `resetUserStroage.ts`, `StorageOverview.tsx`, `StoragePlans.tsx`) reference `5 * 1024` (`5120` MB / 5 GB) for the `free` tier, whereas `pricing.config.ts` defines Starter as `1024` MB (1 GB).
> - In `BillingDailog.tsx` and `BillingForm.tsx`, direct payment processing is currently locked ("Pay with Dodo Payment (coming soon)"); upgrades proceed when total price reaches `0` via a 100% discount coupon (e.g., `FREE100` from `seed.ts`) or by selecting the 15-day Free Trial.

### Background Maintenance Jobs (`apps/backend/src/jobs/cleaner.ts`)

Started automatically when `apps/backend` boots:

- **Stale Decoding Cleaner** (runs at startup and every **15 minutes**): Marks `File` rows stuck in `processingStatus: 'processing'` for more than **5 hours** as `'failed'`.
- **Trial Expiry Cleaner** (runs at startup and every **24 hours**): Downgrades `UserStorage` records with `plan: 'trial'` and `trialExpiresAt <= now` back to `plan: 'free'` (`totalStorage: 5120` MB, `trialExpiresAt: null`).

---

## 9. Security Model

- **Session & Route Protection**: Clerk JWTs protect all `protectedProcedure` tRPC routes (`ctx.auth.userId`). Unauthenticated users are redirected to `/sign-in` by `RequireDashboardAccess`.
- **Folder & Object Ownership**:
  - Folder mutations (`rename`, `move`, `trash`, `deletePermanently`, `updateShareSettings`, `addShare`, `removeShare`) verify `ownerId === ctx.auth.userId`.
  - File uploads (`file.create` and `/api/sdk/register-file`) validate that `objectKey` starts with `<userId>/<folderId>/` to prevent path/key spoofing across users or folders.
  - Presigned download URLs expire in **300 seconds** and enforce `Content-Disposition: attachment` with sanitized filenames.
- **Webhook & Inter-Service Authentication**:
  - Clerk webhooks require valid Svix cryptographic signatures (`CLERK_WEBHOOK_SECRET`).
  - Optix-to-Backend callbacks require matching `X-Optix-Secret` headers (`OPTIX_SECRET`).
- **API Key Protection**:
  - `ast_sk_...` private secrets are shown once in `DeveloperSettings`, stored encrypted with AES-256-CBC (`API_KEY_ENCRYPTION_KEY`), and optionally scoped to a single `folderId`.
  - Requests require a fresh timestamp (±5 minutes) and constant-time HMAC comparison (`crypto.timingSafeEqual`).

---

## 10. Environment Variables Reference

### `apps/backend/.env`

| Variable                               | Required               | Default / Purpose                                                                       |
| -------------------------------------- | ---------------------- | --------------------------------------------------------------------------------------- |
| `PORT`                                 | No                     | `5000` — Express HTTP listen port                                                       |
| `DATABASE_URL`                         | **Yes**                | PostgreSQL connection string (Neon / local Postgres)                                    |
| `CLERK_SECRET_KEY`                     | **Yes**                | Clerk backend API key                                                                   |
| `CLERK_PUBLISHABLE_KEY`                | **Yes**                | Clerk publishable key                                                                   |
| `CLERK_AUTHORIZED_PARTIES`             | Recommended            | Comma-separated allowed frontend origins (e.g., `http://localhost:5173`)                |
| `CLERK_WEBHOOK_SECRET`                 | **Yes** (for webhooks) | Svix signing secret for `/webhooks/clerk`                                               |
| `R2_ACCESS_KEY_ID`                     | **Yes**                | Cloudflare R2 access key                                                                |
| `R2_SECRET_ACCESS_KEY`                 | **Yes**                | Cloudflare R2 secret key                                                                |
| `R2_BUCKET`                            | **Yes**                | Target Cloudflare R2 bucket name                                                        |
| `R2_ENDPOINT`                          | **Yes**                | R2 S3-compatible endpoint (`https://<account-id>.r2.cloudflarestorage.com`)             |
| `R2_PUBLIC_BASE_URL` / `R2_PUBLIC_URL` | Recommended            | Public CDN/bucket base URL for resolved browser asset URLs                              |
| `REDIS_URL`                            | Recommended            | Redis connection string (defaults to `redis://localhost:6379`; supports `rediss://`)    |
| `OPTIX_SECRET`                         | Recommended            | Shared secret validating `/api/optix/*` callbacks (fallback `'optix-super-secret-key'`) |
| `API_KEY_ENCRYPTION_KEY`               | Recommended            | 32-byte key for AES-256-CBC encryption of `ApiKey.secretHash`                           |

### `apps/frontend/.env`

| Variable                     | Required | Default / Purpose                                                 |
| ---------------------------- | -------- | ----------------------------------------------------------------- |
| `VITE_CLERK_PUBLISHABLE_KEY` | **Yes**  | Clerk frontend publishable key                                    |
| `VITE_API_URL`               | **Yes**  | Backend base URL (e.g., `http://localhost:5000`; throws if unset) |
| `VITE_OPTIX_URL`             | No       | Optix base URL (defaults to `http://localhost:5001`)              |

### `apps/optix/.env`

| Variable                                         | Required    | Default / Purpose                                                            |
| ------------------------------------------------ | ----------- | ---------------------------------------------------------------------------- |
| `PORT`                                           | No          | `5001` — Gin HTTP listen port                                                |
| `REDIS_URL`                                      | No          | `redis://localhost:6379` — Redis queue connection (`rediss://` supported)    |
| `BACKEND_URL`                                    | No          | `http://localhost:5000` — Core backend URL for callbacks                     |
| `OPTIX_SECRET`                                   | Recommended | Shared secret sent in `X-Optix-Secret` (fallback `'optix-super-secret-key'`) |
| `R2_ENDPOINT`                                    | **Yes**     | Cloudflare R2 endpoint URL                                                   |
| `R2_ACCESS_KEY_ID`                               | **Yes**     | Cloudflare R2 access key                                                     |
| `R2_SECRET_ACCESS_KEY`                           | **Yes**     | Cloudflare R2 secret key                                                     |
| `R2_BUCKET`                                      | **Yes**     | Cloudflare R2 bucket name                                                    |
| `R2_PUBLIC_BASE_URL`                             | Recommended | Public base URL prefixed to uploaded tracks and thumbnails                   |
| `FFMPEG_PATH` / `FFPROBE_PATH` / `PDFTOPPM_PATH` | No          | Optional explicit overrides for binary executable paths                      |

---

## 11. Local Development, Build & Deployment

### Prerequisites

- **Node.js** `>= 20` and **pnpm** `10.33.0` (`corepack enable`)
- **Go** `1.26.x` (plus `air` for hot-reloading Optix via `pnpm optix`)
- **FFmpeg / FFprobe** and **Poppler (`pdftoppm`)** installed on `PATH` when running Optix locally outside Docker
- **PostgreSQL** (local or Neon), **Redis**, **Clerk**, and **Cloudflare R2**

### Common Workspace Commands

```bash
# Install all workspace dependencies
pnpm install

# Generate Prisma Client & push schema to Postgres
pnpm --filter aset-backend gen
pnpm push

# Seed coupon codes (run inside apps/backend)
pnpm --filter aset-backend exec tsx src/seed/seed.ts

# Run frontend and backend dev servers in parallel
pnpm dev

# Or run frontend / backend individually
pnpm dev:frontend
pnpm dev:backend

# Run Optix Go service with hot reload (.air.toml)
pnpm optix

# Lint & format across monorepo
pnpm lint
pnpm format

# Build all workspaces
pnpm build
```

### Docker Compose (`apps/backend/docker-compose.yml`)

Profile-based services allow starting infrastructure and apps modularly (see `apps/backend/command.sh`):

```bash
docker compose -f apps/backend/docker-compose.yml --profile postgres up -d
docker compose -f apps/backend/docker-compose.yml --profile redis up -d
docker compose -f apps/backend/docker-compose.yml --profile backend up -d
docker compose -f apps/backend/docker-compose.yml --profile optix up -d
```

### CI/CD & Hosting

- **Frontend (Vercel)**: Configured via root `vercel.json` (`pnpm -w run build:vercel`, which generates Prisma types for `@aset/api` typecheck and builds `apps/frontend`) plus `apps/frontend/vercel.json` SPA catch-all rewrite to `/index.html`.
- **Backend (GitHub Actions -> DigitalOcean)**: `.github/workflows/deploy.yml` triggers on pushes to `main` touching `apps/backend/**` or `packages/**`, SSHes into the server, runs `pnpm install --frozen-lockfile`, `pnpm run push`, `pnpm run build` (`esbuild`), and restarts PM2 process `aset-backend`.
- **Backend (Jenkins)**: `apps/backend/Jenkinsfile` builds the multi-stage backend Docker image, injects `.env`, brings up `api` + `postgres` via Compose, and smoke-tests `http://127.0.0.1:${PORT}/`.
- **Optix (Docker)**: Built via `apps/optix/Dockerfile` (published image `downloadmaster/aset-optix` referenced in Compose).

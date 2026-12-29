# MenuSlug — Google Drive QR Menu Maker & Viewer

A free, production-ready **Next.js (App Router) + TypeScript + Tailwind CSS** app for creating permanent restaurant QR menus backed by Google Drive PDFs — with **zero third-party QR dashboard APIs**.

## How It Works

1. Upload your menu PDF to Google Drive and set **Share → General access** to **Anyone with the link (Viewer)**.
2. Open `/` (**Menu Maker**), enter your restaurant name, permanent slug (e.g. `royal-spice`), and paste any Google Drive share URL or File ID.
3. Save & publish to create `<origin>/menu/<slug>`. Download the print-ready QR code as **PNG** (1200px+) or **SVG**.
4. Whenever your menu changes, update the existing file in Google Drive via **Right-click → File information → Manage versions → Upload new version**. The Drive File ID stays permanent, so you never have to reprint QR codes.

## Quick Start

```bash
npm install
npm run dev
```

Visit:
- **Menu Maker:** `http://localhost:3000/`
- **Example Customer Menu:** `http://localhost:3000/menu/royal-spice`

Production build:

```bash
npm run typecheck
npm run build
npm start
```

## Google Drive Permissions & Caching

- **Required Permission:** Set the PDF file's sharing to **Anyone with the link → Viewer**. If left as *Restricted*, guests see a Google Sign-In screen or blank frame. The `/menu/[slug]` Server Component performs a lightweight server-side probe and displays a warning banner if access appears restricted.
- **Version Updates & Cache:** Use **Manage versions → Upload new version** instead of deleting and re-uploading (which generates a new File ID and breaks existing slugs). After uploading a new version, Google Drive usually refreshes the `/preview` embed within 1–2 minutes; guests can tap **Refresh** in the menu header to re-request the latest version, and all `/menu/[slug]` and `/api/menus` responses send `Cache-Control: no-store`.

## Storage Note (Local JSON vs Production DB)

By default, menus persist in `data/menus.json` with atomic writes and an in-process write mutex (configurable via `MENUS_DATA_PATH`). If deploying to a serverless platform with an ephemeral or read-only filesystem (such as Vercel), swap `readAllMenus()` / `writeFileAtomically()` in `lib/menu-store.ts` for MongoDB, MySQL, PostgreSQL, or Redis/KV using the same exported function signatures.

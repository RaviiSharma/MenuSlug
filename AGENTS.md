# Project Engineering Rules & Local Memory (MenuSlug)

Follow these standards whenever adding, modifying, or reviewing code in this repository:

## 1. Visual Theme & Mobile-First Responsiveness
- **Color Palette:** Warm editorial ivory & espresso-amber family (user-preferred theme):
  - Canvas background: `#faf8f5` (warm ivory)
  - Card surfaces: `#ffffff`
  - Subtle muted surface: `#f4efe8`
  - Borders: `#e5ddd1` (default), `#cfc4b4` (strong)
  - Primary ink: `#1c1917` (deep espresso)
  - Muted ink: `#57534e`
  - Primary accent: `#b45309` (hover `#92400e`, soft `#fef3c7`)
- **Mobile-First Usability:** Design for `360px–430px` phone screens first so restaurant admins can create and download QR menus easily from a mobile phone:
  - Minimum touch target height of `44px` (`min-h-11`) for interactive buttons/inputs.
  - Input font size `>= 1rem` (`16px`) to prevent iOS auto-zoom on focus.
  - No horizontal overflow at any viewport width.
  - Provide quick access to the Live QR Preview & Download controls on mobile via a sticky bottom bar and native `<dialog>` modal preview sheet (mounted only while open).
  - Use dynamic viewport units (`100dvh` / `h-dvh`) for the Customer Menu viewer.

## 2. QR Print & Scanning Standards
- **Minimum print size:** Always keep printed QR codes at least **2.5 × 2.5 cm** (**5 × 5 cm+** recommended for table tents).
- **White quiet zone:** Always preserve a **4-module white quiet zone** (`QR_QUIET_ZONE_MODULES = 4`) on all four sides of the QR matrix in Live Preview, SVG, and PNG exports.
- **Matte finish:** Recommend **matte lamination** instead of glossy lamination so tube-light and camera-flash glare never block phone scanning.

## 3. TypeScript & DRY Standards
- Use **strict TypeScript** (`strict: true`, zero `any`) across all app, component, lib, API, config, and test files.
- **DRY:** Share constants, validation rules, contrast math, API response helpers, and reusable UI primitives (`components/ui/*`) instead of duplicating logic across files.
- Keep `lib/qr-renderer.ts` as the single source of truth for Live Preview, SVG export, and PNG export.

## 4. Security Best Practices
- **Input validation everywhere:** Validate on client for UX and re-validate strictly on the server for security.
- **Slugs:** Enforce lowercase alphanumeric + single hyphen regex, reject reserved slugs (`api`, `admin`, `_next`, `menu`, etc.) and prototype keys (`__proto__`, `constructor`, `prototype`).
- **Google Drive SSRF protection:** Validate `driveFileId` against `/^[a-zA-Z0-9_-]{15,100}$/` and URL-encode it into the hardcoded `https://drive.google.com` origin before any server-side `fetch()`, with `redirect: "manual"` and a short timeout.
- **Image/SVG XSS prevention:** Strictly XML-escape all text rendered inside SVGs, validate all hex colors (`/^#[0-9a-fA-F]{6}$/`), and verify both MIME prefix **and** base64 magic bytes (`PNG`, `JPEG`, `WEBP`) on custom logos. Never allow `data:image/svg+xml` or `javascript:`.
- **API protections:** Enforce request size limits (`413`), JSON `Content-Type` checks (`415`), same-origin verification on mutating requests (`403`), and sliding-window rate limiting (`429`).
- **Security headers:** Keep CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security` configured in `next.config.ts`.
- **Atomic writes:** Persist JSON store updates via serialized mutex + temp file (`crypto.randomUUID()`) + atomic rename. Never use `localStorage` as the source of truth for published menu slugs.

## 5. Testing & Verification
- Maintain **Vitest** + **React Testing Library** suites in `tests/` covering libs, API routes, and UI components including edge cases.
- After code changes, always run:
  - `npm test`
  - `npm run typecheck`
  - `npm run build`

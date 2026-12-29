import { QrCode } from "lucide-react";

export function BrandMark() {
  return (
    <div className="flex items-center gap-2.5 sm:gap-3">
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink text-amber-300 shadow-sm"
        aria-hidden="true"
      >
        <QrCode className="h-5 w-5" />
      </div>
      <div>
        <span className="block text-base font-extrabold leading-tight tracking-tight text-ink">
          MenuSlug
        </span>
        <span className="block text-[11px] font-medium text-ink-muted sm:text-xs">
          Google Drive PDF Menus
        </span>
      </div>
    </div>
  );
}

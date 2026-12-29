import Link from "next/link";
import { ArrowLeft, QrCode } from "lucide-react";

export default function MenuNotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-12 text-center">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-7 shadow-[0_8px_30px_rgba(28,25,23,0.06)] sm:p-8">
        <div
          className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent"
          aria-hidden="true"
        >
          <QrCode className="h-7 w-7" />
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight text-ink">
          Menu not found
        </h1>

        <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
          We couldn&apos;t find a restaurant menu at this link. The QR code may
          point to a slug that hasn&apos;t been published yet or was removed.
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            href="/"
            className="btn-fx inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-accent-hover hover:shadow-md sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Go to Menu Maker
          </Link>
        </div>
      </div>
    </main>
  );
}

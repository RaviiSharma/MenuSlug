import { AlertTriangle, Check, Info } from "lucide-react";

export type BannerTone = "success" | "error" | "warning" | "info";

interface StatusBannerProps {
  tone: BannerTone;
  children: React.ReactNode;
  role?: "alert" | "status";
  className?: string;
}

const TONE_STYLES: Record<
  BannerTone,
  { box: string; icon: React.ReactNode }
> = {
  success: {
    box: "border-emerald-200 bg-emerald-50 text-emerald-950",
    icon: <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />,
  },
  error: {
    box: "border-red-200 bg-red-50 text-red-950",
    icon: <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />,
  },
  warning: {
    box: "border-amber-300 bg-amber-50 text-amber-950",
    icon: <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />,
  },
  info: {
    box: "border-border bg-surface-muted text-ink-muted",
    icon: <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />,
  },
};

export function StatusBanner({
  tone,
  children,
  role,
  className = "",
}: StatusBannerProps) {
  const style = TONE_STYLES[tone];
  const resolvedRole =
    role ?? (tone === "error" || tone === "warning" ? "alert" : "status");

  return (
    <div
      role={resolvedRole}
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm ${style.box} ${className}`}
    >
      {style.icon}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

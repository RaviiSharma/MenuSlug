"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { StatusBanner } from "@/components/ui/StatusBanner";

interface LoginFormProps {
  authConfigured: boolean;
}

export function LoginForm({ authConfigured }: LoginFormProps) {
  const router = useRouter();
  const passwordId = useId();
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!password.trim()) {
      setError("Enter your admin password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Sign-in failed. Please try again.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {!authConfigured && (
        <StatusBanner tone="warning">
          <p className="text-xs leading-relaxed">
            Set <strong>ADMIN_PASSWORD</strong> and{" "}
            <strong>SESSION_SECRET</strong> in Vercel Project Settings →
            Environment Variables to enable studio login.
          </p>
        </StatusBanner>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={passwordId} className="text-sm font-semibold text-ink">
          Admin Password
        </label>
        <input
          id={passwordId}
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Enter studio password"
          className="field-input min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2 text-ink placeholder:text-stone-400 transition focus:border-accent"
        />
      </div>

      {error && (
        <StatusBanner tone="error">
          <p className="text-xs font-medium">{error}</p>
        </StatusBanner>
      )}

      <button
        type="submit"
        disabled={isSubmitting || !authConfigured}
        className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-accent-hover hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Signing in…
          </>
        ) : (
          <>
            <Lock className="h-4 w-4" aria-hidden="true" />
            Sign in to MenuSlug Studio
          </>
        )}
      </button>
    </form>
  );
}

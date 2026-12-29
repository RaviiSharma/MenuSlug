import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { BrandMark } from "@/components/ui/BrandMark";
import {
  isAuthConfigured,
  isAuthRequired,
  isServerComponentAuthenticated,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (!isAuthRequired()) {
    redirect("/");
  }

  const alreadyAuthed = await isServerComponentAuthenticated();
  if (alreadyAuthed) {
    redirect("/");
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-[0_8px_30px_rgba(28,25,23,0.06)] sm:p-8">
        <div className="mb-6 flex justify-center">
          <BrandMark />
        </div>

        <div className="mb-6 text-center">
          <h1 className="text-xl font-extrabold tracking-tight text-ink">
            Studio Sign In
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
            Sign in to create, edit, and download QR menus. Customer links
            (<code className="font-mono">/menu/&lt;slug&gt;</code>) remain
            public with no login required.
          </p>
        </div>

        <LoginForm authConfigured={isAuthConfigured()} />
      </div>
    </main>
  );
}

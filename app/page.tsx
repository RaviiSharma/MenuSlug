import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { MenuMaker } from "@/components/MenuMaker";
import {
  isAuthRequired,
  isServerComponentAuthenticated,
} from "@/lib/auth";
import { DatabaseUnavailableError, isMongoConfigured } from "@/lib/db/mongodb";
import { listMenus, type MenuRecord } from "@/lib/menu-store";
import { listCustomTemplates } from "@/lib/repositories/template-repository";
import type { QrTemplate } from "@/lib/qr-design";
import { resolveCanonicalOrigin } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  if (isAuthRequired()) {
    const authed = await isServerComponentAuthenticated();
    if (!authed) {
      redirect("/login");
    }
  }

  const hdrs = await headers();
  const initialOrigin = resolveCanonicalOrigin(
    hdrs.get("x-forwarded-host") ?? hdrs.get("host"),
    hdrs.get("x-forwarded-proto")
  );

  let initialMenus: MenuRecord[] = [];
  let initialTemplates: QrTemplate[] = [];
  let initialDbError: string | null = null;

  try {
    [initialMenus, initialTemplates] = await Promise.all([
      listMenus({ includeArchived: true }),
      listCustomTemplates(),
    ]);
  } catch (err) {
    initialDbError =
      err instanceof DatabaseUnavailableError
        ? err.message
        : "Unable to connect to the database right now. Please refresh shortly.";
  }

  return (
    <MenuMaker
      initialMenus={initialMenus}
      initialTemplates={initialTemplates}
      initialOrigin={initialOrigin}
      authEnabled={isAuthRequired()}
      storageMode={isMongoConfigured() ? "mongodb" : "local"}
      initialDbError={initialDbError}
    />
  );
}

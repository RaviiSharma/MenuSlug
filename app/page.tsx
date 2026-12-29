import { headers } from "next/headers";
import { MenuMaker } from "@/components/MenuMaker";
import { listMenus } from "@/lib/menu-store";
import { resolveSafeOrigin } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const hdrs = await headers();
  const initialOrigin = resolveSafeOrigin(
    hdrs.get("x-forwarded-host") ?? hdrs.get("host"),
    hdrs.get("x-forwarded-proto")
  );
  const initialMenus = await listMenus();

  return (
    <MenuMaker initialMenus={initialMenus} initialOrigin={initialOrigin} />
  );
}

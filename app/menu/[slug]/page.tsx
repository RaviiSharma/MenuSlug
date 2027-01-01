import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MenuViewer } from "@/components/MenuViewer";
import { DatabaseUnavailableError } from "@/lib/db/mongodb";
import { checkDriveFileAccess } from "@/lib/drive";
import { getPublicMenuBySlug, listMenus } from "@/lib/menu-store";

// Pre-build every menu in data/menus.json as static CDN pages and refresh Drive access hourly.
export const revalidate = 3600;

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  try {
    const menus = await listMenus({ includeArchived: false });
    return menus.map((menu) => ({ slug: menu.slug }));
  } catch {
    return [];
  }
}

type MenuPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: MenuPageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const menu = await getPublicMenuBySlug(slug);
    if (!menu) {
      return {
        title: "Menu Not Found",
        description: "The requested QR menu could not be found.",
      };
    }

    const versionTag = encodeURIComponent(
      menu.updatedAt ? String(new Date(menu.updatedAt).getTime()) : "1"
    );
    const faviconHref =
      menu.headerLogo && menu.headerLogo.startsWith("https://")
        ? menu.headerLogo
        : `/menu/${encodeURIComponent(menu.slug)}/favicon?v=${versionTag}`;

    return {
      title: `${menu.restaurantName} Menu`,
      description: `View the latest digital menu for ${menu.restaurantName}.`,
      icons: {
        icon: [{ url: faviconHref }],
        shortcut: [{ url: faviconHref }],
        apple: [{ url: faviconHref }],
      },
    };
  } catch {
    return {
      title: "Menu Temporarily Unavailable",
    };
  }
}

export default async function CustomerMenuPage({ params }: MenuPageProps) {
  const { slug } = await params;

  let menu;
  try {
    menu = await getPublicMenuBySlug(slug);
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) {
      return (
        <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-12 text-center">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-7 shadow-sm">
            <h1 className="text-xl font-extrabold text-ink">
              Menu temporarily unavailable
            </h1>
            <p className="mt-2 text-sm text-ink-muted">
              We&apos;re having trouble reaching the menu database. Please wait a
              moment and refresh this page.
            </p>
            <a
              href={`/menu/${encodeURIComponent(slug)}`}
              className="btn-fx mt-5 inline-flex min-h-9 items-center justify-center rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white hover:bg-accent-hover"
            >
              Try Again
            </a>
          </div>
        </main>
      );
    }
    throw error;
  }

  if (!menu) {
    notFound();
  }

  const driveAccess = await checkDriveFileAccess(menu.driveFileId);

  return (
    <MenuViewer
      restaurantName={menu.restaurantName}
      slug={menu.slug}
      driveFileId={menu.driveFileId}
      driveAccess={driveAccess}
    />
  );
}

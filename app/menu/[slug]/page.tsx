import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MenuViewer } from "@/components/MenuViewer";
import { checkDriveFileAccess } from "@/lib/drive";
import { getMenuBySlug } from "@/lib/menu-store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type MenuPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: MenuPageProps): Promise<Metadata> {
  const { slug } = await params;
  const menu = await getMenuBySlug(slug);

  if (!menu) {
    return {
      title: "Menu Not Found",
      description: "The requested QR menu could not be found.",
    };
  }

  return {
    title: `${menu.restaurantName} Menu`,
    description: `View the latest digital menu for ${menu.restaurantName}.`,
  };
}

export default async function CustomerMenuPage({ params }: MenuPageProps) {
  const { slug } = await params;
  const menu = await getMenuBySlug(slug);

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

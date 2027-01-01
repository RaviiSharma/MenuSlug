import { NextResponse } from "next/server";
import { renderFaviconSvg } from "@/lib/favicon-svg";
import { isHeaderLogoDataUrl } from "@/lib/header-logo";
import { getPublicMenuBySlug } from "@/lib/menu-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DATA_URI_PARSE = /^data:(image\/(?:png|jpe?g|webp));base64,([A-Za-z0-9+/=]+)$/i;

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { slug } = await context.params;

  const menu = await getPublicMenuBySlug(slug);
  if (!menu) {
    return new NextResponse("Not Found", { status: 404 });
  }

  // Uploaded binary logo served with exact MIME type
  if (menu.headerLogo && isHeaderLogoDataUrl(menu.headerLogo)) {
    const match = DATA_URI_PARSE.exec(menu.headerLogo);
    if (match?.[1] && match[2]) {
      const mimeType =
        match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
      const buffer = Buffer.from(match[2], "base64");
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": mimeType,
          "Content-Length": String(buffer.length),
          "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
  }

  // External HTTPS logo URL: redirect cleanly so browser loads favicon directly
  if (menu.headerLogo && menu.headerLogo.startsWith("https://")) {
    return NextResponse.redirect(menu.headerLogo, {
      status: 302,
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
      },
    });
  }

  // Default / preset vector icon SVG favicon
  const svg = renderFaviconSvg(menu.headerIcon);
  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

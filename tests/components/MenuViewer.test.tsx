import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MenuViewer } from "@/components/MenuViewer";

const SAMPLE_ID = "1EBdXDuZ44u5zLHbxQu4LHEhDwUOlIhJJ";

describe("MenuViewer component", () => {
  it("renders restaurant header, Refresh button, Open PDF link, and accessible iframe", () => {
    render(
      <MenuViewer
        restaurantName="Royal Spice"
        slug="royal-spice"
        driveFileId={SAMPLE_ID}
        driveAccess={{ state: "accessible" }}
      />
    );

    expect(screen.getByRole("heading", { name: "Royal Spice" })).toBeInTheDocument();
    expect(screen.getByText("/menu/royal-spice")).toBeInTheDocument();

    const openLink = screen.getByRole("link", { name: /open pdf/i });
    expect(openLink).toHaveAttribute(
      "href",
      `https://drive.google.com/file/d/${SAMPLE_ID}/view`
    );
    expect(openLink).toHaveAttribute("target", "_blank");

    const iframe = screen.getByTitle("Royal Spice Menu PDF");
    expect(iframe).toHaveAttribute(
      "src",
      `https://drive.google.com/file/d/${SAMPLE_ID}/preview`
    );
    expect(iframe).not.toHaveAttribute("scrolling", "no");
  });

  it("refreshes the iframe src with a cache-busting timestamp param", async () => {
    const user = userEvent.setup();
    render(
      <MenuViewer
        restaurantName="Royal Spice"
        slug="royal-spice"
        driveFileId={SAMPLE_ID}
        driveAccess={{ state: "accessible" }}
      />
    );

    await user.click(screen.getByRole("button", { name: /refresh menu pdf/i }));
    const iframe = screen.getByTitle("Royal Spice Menu PDF");
    expect(iframe.getAttribute("src")).toMatch(/\?v=\d+$/);
  });

  it("toggles troubleshooting help panel via aria-expanded", async () => {
    const user = userEvent.setup();
    render(
      <MenuViewer
        restaurantName="Royal Spice"
        slug="royal-spice"
        driveFileId={SAMPLE_ID}
        driveAccess={{ state: "accessible" }}
      />
    );

    const toggle = screen.getByRole("button", { name: /troubleshooting tips/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/menu not displaying/i)).toBeInTheDocument();
  });

  it("shows clear alert banners for restricted and not-found Drive files", () => {
    const { rerender } = render(
      <MenuViewer
        restaurantName="Royal Spice"
        slug="royal-spice"
        driveFileId={SAMPLE_ID}
        driveAccess={{
          state: "restricted",
          reason: 'Set sharing to "Anyone with the link" (Viewer).',
        }}
      />
    );
    expect(screen.getByText(/permissions may be restricted/i)).toBeInTheDocument();

    rerender(
      <MenuViewer
        restaurantName="Royal Spice"
        slug="royal-spice"
        driveFileId={SAMPLE_ID}
        driveAccess={{
          state: "not_found",
          reason: "File moved to Trash.",
        }}
      />
    );
    expect(screen.getByText(/not found on google drive/i)).toBeInTheDocument();
  });
});

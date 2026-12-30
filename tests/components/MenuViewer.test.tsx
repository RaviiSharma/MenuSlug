import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MenuViewer } from "@/components/MenuViewer";

const backMock = vi.fn();
const pushMock = vi.fn();
const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    back: backMock,
    push: pushMock,
    refresh: refreshMock,
  }),
}));

const SAMPLE_ID = "1EBdXDuZ44u5zLHbxQu4LHEhDwUOlIhJJ";

describe("MenuViewer component", () => {
  beforeEach(() => {
    backMock.mockClear();
    pushMock.mockClear();
    refreshMock.mockClear();
    Object.defineProperty(document, "referrer", {
      value: "",
      configurable: true,
    });
    Object.defineProperty(window.history, "length", {
      value: 1,
      configurable: true,
    });
  });

  it("renders back button, restaurant header, Refresh button, Open PDF link, and accessible iframe", () => {
    render(
      <MenuViewer
        restaurantName="Royal Spice"
        slug="royal-spice"
        driveFileId={SAMPLE_ID}
        driveAccess={{ state: "accessible" }}
      />
    );

    expect(screen.getByRole("button", { name: /go back/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Royal Spice" })).toBeInTheDocument();
    expect(screen.queryByText("/menu/royal-spice")).not.toBeInTheDocument();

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

  it("falls back to / on deep-link back click and calls router.back() for same-origin history", async () => {
    const user = userEvent.setup();
    render(
      <MenuViewer
        restaurantName="Royal Spice"
        slug="royal-spice"
        driveFileId={SAMPLE_ID}
        driveAccess={{ state: "accessible" }}
      />
    );

    await user.click(screen.getByRole("button", { name: /go back/i }));
    expect(pushMock).toHaveBeenCalledWith("/");
    expect(backMock).not.toHaveBeenCalled();

    Object.defineProperty(document, "referrer", {
      value: `${window.location.origin}/`,
      configurable: true,
    });
    Object.defineProperty(window.history, "length", {
      value: 3,
      configurable: true,
    });
    await user.click(screen.getByRole("button", { name: /go back/i }));
    expect(backMock).toHaveBeenCalledTimes(1);
  });

  it("renders optional header logo and falls back cleanly on broken image URL", () => {
    const { container } = render(
      <MenuViewer
        restaurantName="Food Plaza With An Extraordinarily Long Restaurant Title"
        slug="food-plaza-extra-long-slug-example"
        driveFileId={SAMPLE_ID}
        driveAccess={{ state: "accessible" }}
        headerIcon="coffee"
        headerLogo="https://example.com/broken.png"
      />
    );

    const logo = screen.getByRole("img", { name: /logo/i });
    fireEvent.error(logo);
    expect(screen.queryByRole("img", { name: /logo/i })).not.toBeInTheDocument();
    expect(container.querySelector("header svg")).toBeInTheDocument();

    const heading = screen.getByRole("heading");
    expect(heading.className).toContain("truncate");
  });

  it("refreshes both iframe src cache-buster and server route data", async () => {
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
    expect(refreshMock).toHaveBeenCalledTimes(1);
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

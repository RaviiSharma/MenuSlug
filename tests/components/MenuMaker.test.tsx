import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MenuMaker } from "@/components/MenuMaker";
import type { MenuRecord } from "@/lib/menu-store";
import { DEFAULT_QR_DESIGN } from "@/lib/qr-design";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}));

const SAMPLE_ID = "1EBdXDuZ44u5zLHbxQu4LHEhDwUOlIhJJ";

const INITIAL_MENUS: MenuRecord[] = [
  {
    slug: "royal-spice",
    restaurantName: "Royal Spice",
    driveFileId: SAMPLE_ID,
    driveUrl: `https://drive.google.com/file/d/${SAMPLE_ID}/view`,
    status: "active",
    qrColor: "#1c1917",
    qrBgColor: "#ffffff",
    qrSize: 240,
    showLabel: true,
    subtitle: "Scan to view our latest menu",
    qrDesign: DEFAULT_QR_DESIGN,
    hasCustomLogo: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    archivedAt: null,
  },
];

describe("MenuMaker component", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("validates empty fields on New Menu submit and focuses first error", async () => {
    const user = userEvent.setup();
    render(
      <MenuMaker
        initialMenus={INITIAL_MENUS}
        initialOrigin="http://localhost:3000"
      />
    );

    await user.click(screen.getByRole("button", { name: /new/i }));
    const nameInput = screen.getByRole("textbox", { name: /restaurant name/i });
    expect(nameInput).toHaveFocus();

    await user.click(screen.getByRole("button", { name: /save & publish menu/i }));
    expect(await screen.findByText(/enter your restaurant name/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a url slug/i)).toBeInTheDocument();
    expect(screen.getByText(/paste a google drive share url/i)).toBeInTheDocument();
    expect(nameInput).toHaveFocus();
  });

  it("auto-slugifies name, extracts Drive ID, publishes via POST, and saves template", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          created: true,
          menu: {
            slug: "red-bistro",
            restaurantName: "Red Bistro",
            driveFileId: SAMPLE_ID,
            driveUrl: `https://drive.google.com/file/d/${SAMPLE_ID}/view`,
            status: "active",
            qrColor: "#1c1917",
            qrBgColor: "#ffffff",
            qrSize: 240,
            showLabel: true,
            subtitle: "Scan to view our latest menu",
            qrDesign: DEFAULT_QR_DESIGN,
            createdAt: "2026-01-02T00:00:00.000Z",
            updatedAt: "2026-01-02T00:00:00.000Z",
            archivedAt: null,
          },
        }),
        { status: 201 }
      )
    );

    render(
      <MenuMaker
        initialMenus={INITIAL_MENUS}
        initialOrigin="http://localhost:3000"
      />
    );

    await user.click(screen.getByRole("button", { name: /new/i }));
    await user.type(screen.getByRole("textbox", { name: /restaurant name/i }), "Red Bistro");
    expect(screen.getByLabelText(/url slug/i)).toHaveValue("red-bistro");

    fireEvent.change(
      screen.getByLabelText(/google drive share url or file id/i),
      {
        target: {
          value: `https://drive.google.com/file/d/${SAMPLE_ID}/view?usp=sharing`,
        },
      }
    );
    expect(screen.getByText(/file id extracted/i)).toBeInTheDocument();

    await user.click(screen.getByLabelText(/save template when finished/i));
    await user.type(screen.getByPlaceholderText(/template name/i), "Red House");

    await user.click(screen.getByRole("button", { name: /save & publish menu/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/menus",
        expect.objectContaining({ method: "POST" })
      );
    });
    expect(await screen.findByText(/published "red bistro" at \/menu\/red-bistro/i)).toBeInTheDocument();
    expect(window.localStorage.getItem("menuslug_custom_templates_v1")).toContain("Red House");
  }, 15000);

  it("supports archive (soft-delete), restore, and copy permanent URL", async () => {
    const user = userEvent.setup();
    const clipboardSpy = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ deleted: true, archived: true }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ restored: true }), { status: 200 })
      );

    render(
      <MenuMaker
        initialMenus={INITIAL_MENUS}
        initialOrigin="http://localhost:3000"
      />
    );

    await user.click(screen.getByRole("button", { name: /copy url for royal spice/i }));
    expect(clipboardSpy).toHaveBeenCalledWith(
      "http://localhost:3000/menu/royal-spice"
    );

    // Archive (soft-delete)
    await user.click(screen.getByRole("button", { name: /archive royal spice/i }));
    await user.click(screen.getByRole("button", { name: /^archive$/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/menus/royal-spice",
        expect.objectContaining({ method: "DELETE" })
      );
    });

    // Switch to Archived tab & restore
    await user.click(screen.getByRole("tab", { name: /archived \(1\)/i }));
    await user.click(screen.getByRole("button", { name: /restore/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/menus/royal-spice",
        expect.objectContaining({ method: "PATCH" })
      );
    });
    expect(await screen.findByText(/restored \/menu\/royal-spice/i)).toBeInTheDocument();
  }, 15000);

  it("opens and closes the mobile QR preview dialog", async () => {
    const user = userEvent.setup();
    render(
      <MenuMaker
        initialMenus={INITIAL_MENUS}
        initialOrigin="http://localhost:3000"
      />
    );

    await user.click(screen.getByRole("button", { name: /preview qr/i }));
    const dialog = screen.getByRole("dialog", { name: /live qr preview/i });
    expect(dialog).toHaveAttribute("open");

    await user.click(screen.getByRole("button", { name: /close qr preview/i }));
    expect(dialog).not.toHaveAttribute("open");
  });

  it("shows print & scan best practices (2.5 cm min, 5 cm table tent, quiet zone, matte finish)", () => {
    render(
      <MenuMaker
        initialMenus={INITIAL_MENUS}
        initialOrigin="http://localhost:3000"
      />
    );

    expect(screen.getAllByText(/2\.5 × 2\.5 cm/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/5 × 5 cm/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/white quiet zone/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/matte/i).length).toBeGreaterThanOrEqual(1);
  });

  it("warns when a Google Drive file ID is shared by multiple active menus", async () => {
    const user = userEvent.setup();
    const OTHER_ID = "1VUMOxCgHN_s9d0_a5XApwItZ6KkHhyeb";
    const sharedMenus: MenuRecord[] = [
      ...INITIAL_MENUS,
      {
        ...INITIAL_MENUS[0],
        slug: "food-plaza",
        restaurantName: "Food Plaza",
      },
    ];

    render(
      <MenuMaker
        initialMenus={sharedMenus}
        initialOrigin="http://localhost:3000"
      />
    );

    // Form warns because editing royal-spice shares SAMPLE_ID with food-plaza
    expect(screen.getByText(/shared google drive pdf/i)).toBeInTheDocument();
    // Saved Menus marks both active rows
    expect(screen.getAllByText(/shared pdf/i)).toHaveLength(2);

    // Switching to a separate Drive file ID clears the form warning immediately
    const driveField = screen.getByLabelText(/google drive share url or file id/i);
    fireEvent.change(driveField, {
      target: { value: `https://drive.google.com/file/d/${OTHER_ID}/view` },
    });
    expect(screen.queryByText(/shared google drive pdf/i)).not.toBeInTheDocument();

    // New menu with the same shared Drive file ID triggers the warning again
    await user.click(screen.getByRole("button", { name: /new/i }));
    fireEvent.change(
      screen.getByLabelText(/google drive share url or file id/i),
      { target: { value: SAMPLE_ID } }
    );
    expect(screen.getByText(/shared google drive pdf/i)).toBeInTheDocument();
  });
});

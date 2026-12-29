import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QrCard } from "@/components/QrCard";
import { DEFAULT_QR_DESIGN } from "@/lib/qr-design";

describe("QrCard component", () => {
  it("renders styled SVG QR markup with accessible label", () => {
    render(
      <QrCard
        value="https://example.com/menu/royal-spice"
        restaurantName="Royal Spice"
        subtitle="Scan menu"
        showLabel={true}
        design={DEFAULT_QR_DESIGN}
      />
    );

    const svg = screen.getByRole("img", { name: /royal spice qr menu code/i });
    expect(svg).toBeInTheDocument();
  });

  it("displays checkerboard transparency backing only when transparentBackground is enabled", () => {
    const { container, rerender } = render(
      <QrCard
        value="https://example.com/menu/royal-spice"
        restaurantName="Royal Spice"
        subtitle=""
        showLabel={false}
        design={{ ...DEFAULT_QR_DESIGN, transparentBackground: false }}
      />
    );
    expect(container.firstElementChild?.className).not.toContain("border-dashed");

    rerender(
      <QrCard
        value="https://example.com/menu/royal-spice"
        restaurantName="Royal Spice"
        subtitle=""
        showLabel={false}
        design={{ ...DEFAULT_QR_DESIGN, transparentBackground: true }}
      />
    );
    expect(container.firstElementChild?.className).toContain("border-dashed");
  });
});

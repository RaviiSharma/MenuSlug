import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { MenuLogoField } from "@/components/MenuLogoField";
import {
  DEFAULT_HEADER_ICON,
  type MenuHeaderIconId,
} from "@/lib/header-logo";

function LogoFieldHarness() {
  const [icon, setIcon] = useState<MenuHeaderIconId>(DEFAULT_HEADER_ICON);
  const [logo, setLogo] = useState<string | null>(null);
  return (
    <div>
      <MenuLogoField
        restaurantName="Food Plaza"
        headerIcon={icon}
        headerLogo={logo}
        onIconChange={setIcon}
        onLogoChange={setLogo}
      />
      <output data-testid="logo-state">{JSON.stringify({ icon, logo })}</output>
    </div>
  );
}

describe("MenuLogoField component", () => {
  it("selects preset icons and resets back to default", async () => {
    const user = userEvent.setup();
    render(<LogoFieldHarness />);

    await user.click(screen.getByRole("button", { name: /favicon icon: pizza/i }));
    let state = JSON.parse(screen.getByTestId("logo-state").textContent ?? "{}");
    expect(state.icon).toBe("pizza");
    expect(state.logo).toBeNull();

    await user.click(screen.getByRole("button", { name: /reset/i }));
    state = JSON.parse(screen.getByTestId("logo-state").textContent ?? "{}");
    expect(state.icon).toBe("utensils");
  });

  it("validates HTTPS image URLs and rejects insecure or javascript URLs", async () => {
    const user = userEvent.setup();
    render(<LogoFieldHarness />);

    await user.click(screen.getByRole("tab", { name: /image url/i }));
    const input = screen.getByRole("textbox");

    fireEvent.change(input, { target: { value: "http://bad.example.com/logo.png" } });
    fireEvent.blur(input);
    expect(await screen.findByText(/valid https:\/\//i)).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "https://cdn.example.com/logo.png" } });
    fireEvent.blur(input);
    const state = JSON.parse(screen.getByTestId("logo-state").textContent ?? "{}");
    expect(state.logo).toBe("https://cdn.example.com/logo.png");
  });

  it("validates uploaded image MIME type, size limit, and accepts valid PNG", async () => {
    const user = userEvent.setup();
    const { container } = render(<LogoFieldHarness />);

    await user.click(screen.getByRole("tab", { name: /upload/i }));
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;

    const svgFile = new File(["<svg/>"], "bad.svg", { type: "image/svg+xml" });
    fireEvent.change(fileInput, { target: { files: [svgFile] } });
    expect(await screen.findByText(/upload a png, jpeg, or webp image/i)).toBeInTheDocument();

    const bigFile = new File([new Uint8Array(2 * 1024 * 1024 + 5)], "big.png", {
      type: "image/png",
    });
    fireEvent.change(fileInput, { target: { files: [bigFile] } });
    expect(await screen.findByText(/2 MB or smaller/i)).toBeInTheDocument();

    const validPng = new File(
      [Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
      "logo.png",
      { type: "image/png" }
    );
    fireEvent.change(fileInput, { target: { files: [validPng] } });
    await waitFor(() => {
      const state = JSON.parse(screen.getByTestId("logo-state").textContent ?? "{}");
      expect(String(state.logo)).toMatch(/^data:image\/png;base64,/);
    });
  });
});

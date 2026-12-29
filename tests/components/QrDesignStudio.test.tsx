import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { QrDesignStudio } from "@/components/QrDesignStudio";
import {
  DEFAULT_QR_DESIGN,
  type QrDesignConfig,
  type QrTemplate,
} from "@/lib/qr-design";

function StudioHarness({
  initialDesign = DEFAULT_QR_DESIGN,
  customTemplates = [],
  onDeleteCustomTemplate = vi.fn(),
}: {
  initialDesign?: QrDesignConfig;
  customTemplates?: QrTemplate[];
  onDeleteCustomTemplate?: (id: string) => void;
}) {
  const [design, setDesign] = useState(initialDesign);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [templateName, setTemplateName] = useState("");

  return (
    <div>
      <QrDesignStudio
        design={design}
        onChange={setDesign}
        previewValue="https://example.com/menu/royal-spice"
        customTemplates={customTemplates}
        onDeleteCustomTemplate={onDeleteCustomTemplate}
        saveAsTemplate={saveAsTemplate}
        onSaveAsTemplateChange={setSaveAsTemplate}
        templateName={templateName}
        onTemplateNameChange={setTemplateName}
      />
      <output data-testid="state">{JSON.stringify(design)}</output>
    </div>
  );
}

describe("QrDesignStudio component", () => {
  it("switches between Personalized design and Templates tabs and applies a preset", async () => {
    const user = userEvent.setup();
    render(<StudioHarness />);

    await user.click(screen.getByRole("tab", { name: /templates/i }));
    expect(screen.getByText(/royal saffron/i)).toBeInTheDocument();

    await user.click(screen.getByText(/cafe morning/i));
    const state = JSON.parse(screen.getByTestId("state").textContent ?? "{}") as QrDesignConfig;
    expect(state.frame).toBe("coffee-cup");
    expect(state.dotStyle).toBe("dots");
    expect(state.logoPreset).toBe("coffee");
  });

  it("reveals template name input when Save template when finished is checked", async () => {
    const user = userEvent.setup();
    render(<StudioHarness />);

    const checkbox = screen.getByLabelText(/save template when finished/i);
    expect(screen.queryByPlaceholderText(/template name/i)).not.toBeInTheDocument();
    await user.click(checkbox);
    expect(screen.getByPlaceholderText(/template name/i)).toBeInTheDocument();
  });

  it("deletes custom saved templates", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(
      <StudioHarness
        customTemplates={[
          {
            id: "custom-1",
            name: "Patio Brunch",
            description: "coffee-cup · dots",
            design: DEFAULT_QR_DESIGN,
          },
        ]}
        onDeleteCustomTemplate={onDelete}
      />
    );

    await user.click(screen.getByRole("tab", { name: /templates/i }));
    await user.click(screen.getByRole("button", { name: /delete template patio brunch/i }));
    expect(onDelete).toHaveBeenCalledWith("custom-1");
  });

  it("toggles transparent background and inverts colors inside accordions", async () => {
    const user = userEvent.setup();
    render(<StudioHarness />);

    await user.click(screen.getByRole("button", { name: /qr code style/i }));
    const transparentToggle = screen.getByLabelText(/transparent background/i);
    await user.click(transparentToggle);
    let state = JSON.parse(screen.getByTestId("state").textContent ?? "{}") as QrDesignConfig;
    expect(state.transparentBackground).toBe(true);

    await user.click(screen.getByRole("button", { name: /corners/i }));
    await user.click(screen.getByRole("button", { name: /invert colours/i }));
    state = JSON.parse(screen.getByTestId("state").textContent ?? "{}") as QrDesignConfig;
    expect(state.dotColor.color).toBe("#ffffff");
    expect(state.bgColor.color).toBe("#1c1917");
    expect(state.transparentBackground).toBe(false);
  });

  it("updates ECC level and auto-bumps from M to Q when selecting a preset logo", async () => {
    const user = userEvent.setup();
    render(<StudioHarness />);

    await user.click(screen.getByRole("button", { name: /correction level/i }));
    await user.click(screen.getByRole("button", { name: /level m/i }));
    let state = JSON.parse(screen.getByTestId("state").textContent ?? "{}") as QrDesignConfig;
    expect(state.eccLevel).toBe("M");

    await user.click(screen.getByRole("button", { name: /add logo/i }));
    await user.click(screen.getByRole("button", { name: /dining/i }));
    state = JSON.parse(screen.getByTestId("state").textContent ?? "{}") as QrDesignConfig;
    expect(state.logoPreset).toBe("utensils");
    expect(state.eccLevel).toBe("Q");
  });

  it("validates custom logo upload MIME type, size limit, and accepts PNG", async () => {
    const user = userEvent.setup();
    const { container } = render(<StudioHarness />);

    await user.click(screen.getByRole("button", { name: /add logo/i }));
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).toBeTruthy();

    // Reject SVG
    const svgFile = new File(["<svg></svg>"], "bad.svg", { type: "image/svg+xml" });
    fireEvent.change(fileInput, { target: { files: [svgFile] } });
    expect(await screen.findByText(/please upload a jpg, jpeg, or png image/i)).toBeInTheDocument();

    // Reject > 2MB PNG
    const hugeFile = new File([new Uint8Array(2 * 1024 * 1024 + 10)], "big.png", {
      type: "image/png",
    });
    fireEvent.change(fileInput, { target: { files: [hugeFile] } });
    expect(await screen.findByText(/2 MB or smaller/i)).toBeInTheDocument();

    // Accept valid small PNG
    const goodPng = new File(
      [Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
      "logo.png",
      { type: "image/png" }
    );
    fireEvent.change(fileInput, { target: { files: [goodPng] } });
    await waitFor(() => {
      expect(screen.getByText(/custom logo active/i)).toBeInTheDocument();
    });
  });
});

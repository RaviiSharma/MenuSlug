import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RestaurantAvatar } from "@/components/ui/RestaurantAvatar";

describe("RestaurantAvatar component", () => {
  it("renders fallback preset icon when logo is omitted", () => {
    const { container } = render(
      <RestaurantAvatar name="Royal Spice" icon="coffee" logo={null} />
    );
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("renders image when logo is valid and falls back gracefully on image load error", () => {
    const { container, rerender } = render(
      <RestaurantAvatar
        name="Food Plaza"
        icon="pizza"
        logo="https://example.com/broken-logo.png"
      />
    );

    const img = screen.getByRole("img", { name: /food plaza logo/i });
    expect(img).toBeInTheDocument();

    // Simulate broken external image URL
    fireEvent.error(img);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(container.querySelector("svg")).toBeInTheDocument();

    // Updating to a new logo URL clears the error state
    rerender(
      <RestaurantAvatar
        name="Food Plaza"
        icon="pizza"
        logo="https://example.com/new-logo.png"
      />
    );
    expect(screen.getByRole("img", { name: /food plaza logo/i })).toHaveAttribute(
      "src",
      "https://example.com/new-logo.png"
    );
  });
});

// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { TrackedButton } from "../../client/src/components/tracked-button";

// Mark React as used so tsc doesn't strip it before JSX transform.
void React;

describe("TrackedButton", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fires an action event and still invokes the user's onClick", () => {
    const fetchMock = vi.fn(async () =>
      ({
        ok: true,
        status: 201,
        statusText: "Created",
        json: async () => ({ ok: true, data: {} }),
      }) as Response,
    );
    vi.stubGlobal("fetch", fetchMock);

    const onClick = vi.fn();
    const { getByText } = render(
      <TrackedButton
        actionType="stripe_checkout_click"
        targetType="stripe"
        targetId="checkout"
        source="pricing"
        placement="pricing_cta"
        onClick={onClick}
      >
        Start Pro
      </TrackedButton>,
    );

    fireEvent.click(getByText("Start Pro"));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/actions/track",
      expect.objectContaining({ method: "POST" }),
    );
    const body = JSON.parse(
      (fetchMock.mock.calls[0][1] as { body?: string }).body ?? "{}",
    );
    expect(body.actionType).toBe("stripe_checkout_click");
    expect(body.targetType).toBe("stripe");
    expect(body.targetId).toBe("checkout");
    expect(body.source).toBe("pricing");
    expect(body.placement).toBe("pricing_cta");
  });

  it("forwards native button props (disabled, aria-label, className)", () => {
    vi.stubGlobal("fetch", vi.fn());
    const { getByRole } = render(
      <TrackedButton disabled aria-label="Save" className="primary">
        Save
      </TrackedButton>,
    );
    const button = getByRole("button") as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute("aria-label")).toBe("Save");
    expect(button.className).toBe("primary");
  });
});

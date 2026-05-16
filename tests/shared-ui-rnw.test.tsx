/**
 * @vitest-environment jsdom
 *
 * Smoke test that proves @ventureguide/shared-ui components render via
 * react-native-web. Since this repo can't run Expo in CI, this test
 * stands in for the native side — if RNW renders a component
 * successfully, the same JSX is structurally valid for React Native.
 */
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  Button,
  Card,
  Stack,
  Text,
  Input,
  FeatureList,
  QuickLinkGrid,
  SharedUIThemeProvider,
} from "../packages/shared-ui/src";

function withTheme(ui: React.ReactNode) {
  return <SharedUIThemeProvider scheme="light">{ui}</SharedUIThemeProvider>;
}

describe("@ventureguide/shared-ui renders on react-native-web", () => {
  it("renders a labeled Button and fires its onPress", () => {
    const onPress = vi.fn();
    render(
      withTheme(
        <Button accessibilityLabel="Submit form" onPress={onPress}>
          Submit
        </Button>,
      ),
    );
    const button = screen.getByRole("button", { name: "Submit form" });
    fireEvent.click(button);
    expect(onPress).toHaveBeenCalledOnce();
  });

  it("respects Text variant typography", () => {
    render(withTheme(<Text variant="heading">Headline</Text>));
    const headline = screen.getByText("Headline");
    // Heading variant renders an h2 via Text.web.tsx
    expect(headline.tagName.toLowerCase()).toBe("h2");
  });

  it("composes Stack + Card without throwing", () => {
    render(
      withTheme(
        <Card>
          <Stack space="sm">
            <Text>Line one</Text>
            <Text>Line two</Text>
          </Stack>
        </Card>,
      ),
    );
    expect(screen.getByText("Line one")).toBeDefined();
    expect(screen.getByText("Line two")).toBeDefined();
  });

  it("renders an Input with label and error wired up", () => {
    render(
      withTheme(
        <Input label="Email" error="Required" onChangeText={() => undefined} />,
      ),
    );
    expect(screen.getByText("Email")).toBeDefined();
    expect(screen.getByText("Required")).toBeDefined();
  });

  it("renders FeatureList with both positive and negative rows", () => {
    render(
      withTheme(
        <FeatureList
          items={[
            { id: "1", label: "Free formation", supported: true },
            { id: "2", label: "Hidden fees", supported: false },
          ]}
        />,
      ),
    );
    expect(screen.getByText("Free formation")).toBeDefined();
    expect(screen.getByText("Hidden fees")).toBeDefined();
  });

  it("renders QuickLinkGrid and fires onPress for the right card", () => {
    const onPressA = vi.fn();
    const onPressB = vi.fn();
    render(
      withTheme(
        <QuickLinkGrid
          links={[
            { id: "a", title: "Compliance", onPress: onPressA },
            { id: "b", title: "Documents", onPress: onPressB },
          ]}
        />,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Compliance" }));
    expect(onPressA).toHaveBeenCalledOnce();
    expect(onPressB).not.toHaveBeenCalled();
  });
});

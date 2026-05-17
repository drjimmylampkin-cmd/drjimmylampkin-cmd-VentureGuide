/**
 * Cross-platform contract tests.
 *
 * Renders every shared-ui primitive through react-native-web under JSDOM.
 * If a component breaks the RNW contract the build fails in CI.
 *
 * @vitest-environment jsdom
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import {
  Box,
  Stack,
  Text,
  Button,
  Card,
  Icon,
  Input,
  SharedUIThemeProvider,
} from "@ventureguide/shared-ui";

function Wrapper({ children }: { children: React.ReactNode }) {
  return <SharedUIThemeProvider scheme="light">{children}</SharedUIThemeProvider>;
}

describe("shared-ui RNW contract", () => {
  it("renders Box with children", () => {
    render(
      <Wrapper>
        <Box testID="box">
          <Text>inside</Text>
        </Box>
      </Wrapper>,
    );
    expect(screen.getByTestId("box")).toBeTruthy();
  });

  it("renders Stack with spacing", () => {
    render(
      <Wrapper>
        <Stack space="md" testID="stack">
          <Text>a</Text>
          <Text>b</Text>
        </Stack>
      </Wrapper>,
    );
    expect(screen.getByTestId("stack")).toBeTruthy();
  });

  it("renders Text variant=heading as <h2> on web", () => {
    const { container } = render(
      <Wrapper>
        <Text variant="heading">Heading</Text>
      </Wrapper>,
    );
    const h2 = container.querySelector("h2");
    expect(h2).toBeTruthy();
    expect(h2?.textContent).toBe("Heading");
  });

  it("renders Button with label", () => {
    render(
      <Wrapper>
        <Button accessibilityLabel="click me" onPress={() => {}}>
          Click
        </Button>
      </Wrapper>,
    );
    expect(screen.getByLabelText("click me")).toBeTruthy();
  });

  it("renders Card variants without error", () => {
    const { container } = render(
      <Wrapper>
        <Card testID="card-default">Default</Card>
        <Card variant="elevated" testID="card-elevated">Elevated</Card>
        <Card variant="featured" testID="card-featured">Featured</Card>
        <Card variant="ghost" testID="card-ghost">Ghost</Card>
      </Wrapper>,
    );
    expect(screen.getByTestId("card-default")).toBeTruthy();
    expect(screen.getByTestId("card-elevated")).toBeTruthy();
    expect(screen.getByTestId("card-featured")).toBeTruthy();
    expect(screen.getByTestId("card-ghost")).toBeTruthy();
  });

  it("renders Input with label and error", () => {
    render(
      <Wrapper>
        <Input label="Email" error="Required" testID="input" />
      </Wrapper>,
    );
    expect(screen.getByTestId("input")).toBeTruthy();
  });
});

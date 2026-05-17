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
  QuickLinkGrid,
  FeatureList,
  PageHeader,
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

  it("renders QuickLinkGrid with items", () => {
    const { container } = render(
      <Wrapper>
        <QuickLinkGrid
          items={[
            { key: "a", title: "Alpha", subtitle: "First", icon: <span>A</span> },
            { key: "b", title: "Beta", subtitle: "Second", icon: <span>B</span> },
          ]}
        />
      </Wrapper>,
    );
    expect(container.textContent).toContain("Alpha");
    expect(container.textContent).toContain("Beta");
  });

  it("renders QuickLinkGrid empty state as null", () => {
    const { container } = render(
      <Wrapper>
        <QuickLinkGrid items={[]} />
      </Wrapper>,
    );
    expect(container.innerHTML).toBe("");
  });

  it("renders FeatureList with token-colored dots and a11y roles", () => {
    const { container } = render(
      <Wrapper>
        <FeatureList
          items={[
            { key: "f1", label: "Free", included: true },
            { key: "f2", label: "Paid", included: false, description: "Extra cost" },
          ]}
        />
      </Wrapper>,
    );
    expect(container.textContent).toContain("Free");
    expect(container.textContent).toContain("Paid");
    expect(container.textContent).toContain("Extra cost");
    expect(container.querySelector('[role="list"]')).toBeTruthy();
    expect(container.querySelectorAll('[role="listitem"]').length).toBe(2);
  });

  it("renders PageHeader with title, subtitle, badge, and actions", () => {
    const { container } = render(
      <Wrapper>
        <PageHeader
          title="Test Page"
          subtitle="A subtitle"
          badge={<span data-testid="badge">BETA</span>}
          actions={<button data-testid="action">Go</button>}
        />
      </Wrapper>,
    );
    expect(container.textContent).toContain("Test Page");
    expect(container.textContent).toContain("A subtitle");
    expect(screen.getByTestId("badge")).toBeTruthy();
    expect(screen.getByTestId("action")).toBeTruthy();
  });
});

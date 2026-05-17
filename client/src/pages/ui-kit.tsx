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
  colors,
} from "@ventureguide/shared-ui";
import { Layout } from "@/components/layout";
import { useTheme } from "@/lib/theme";
import { CheckCircle, FileText, Shield, Briefcase } from "lucide-react";

/**
 * Living showcase of the @ventureguide/shared-ui primitives rendered on
 * the web via react-native-web. The same components compile against
 * React Native in the mobile app, so anything that looks right here
 * should match (modulo platform-native chrome) in the Expo client.
 */
export default function UiKitPage() {
  const { theme } = useTheme();
  return (
    <Layout>
      <div className="container mx-auto px-4 max-w-3xl py-16 space-y-8">
        <header className="space-y-2">
          <h1 className="text-3xl font-heading font-bold text-foreground">
            Shared UI Kit
          </h1>
          <p className="text-muted-foreground">
            Cross-platform primitives from{" "}
            <code className="bg-muted px-1.5 py-0.5 rounded">
              @ventureguide/shared-ui
            </code>
            . React Native components rendering on the web via{" "}
            <code className="bg-muted px-1.5 py-0.5 rounded">
              react-native-web
            </code>
            .
          </p>
        </header>

        <SharedUIThemeProvider scheme={theme === "dark" ? "dark" : "light"}>
          <Stack space="lg">
            <Card>
              <Stack space="md">
                <Text variant="title" heading>
                  Buttons
                </Text>
                <Stack axis="row" space="sm" style={{ flexWrap: "wrap" }}>
                  <Button onPress={() => alert("primary")}>Primary</Button>
                  <Button variant="secondary" onPress={() => alert("secondary")}>
                    Secondary
                  </Button>
                  <Button variant="ghost" onPress={() => alert("ghost")}>
                    Ghost
                  </Button>
                  <Button variant="danger" onPress={() => alert("danger")}>
                    Danger
                  </Button>
                </Stack>
                <Stack axis="row" space="sm" align="center">
                  <Button size="sm">Small</Button>
                  <Button size="md">Medium</Button>
                  <Button size="lg">Large</Button>
                </Stack>
                <Button loading size="md">
                  Loading
                </Button>
                <Button fullWidth onPress={() => undefined}>
                  Full-width primary
                </Button>
              </Stack>
            </Card>

            <Card variant="elevated">
              <Stack space="md">
                <Text variant="title" heading>
                  Cards
                </Text>
                <Text muted>
                  Cards come in default, elevated, and bordered variants. This one
                  is elevated.
                </Text>
                <Box background="muted" rounded="md" p="md">
                  <Text variant="caption" muted>
                    Inner box on muted surface
                  </Text>
                </Box>
              </Stack>
            </Card>

            <Card variant="bordered">
              <Stack space="sm">
                <Text variant="title" heading>
                  Typography
                </Text>
                <Text variant="display" heading>
                  Display
                </Text>
                <Text variant="heading" heading>
                  Heading
                </Text>
                <Text variant="title">Title</Text>
                <Text variant="bodyLarge">Body large</Text>
                <Text variant="body">Body</Text>
                <Text variant="caption" muted>
                  Caption muted
                </Text>
              </Stack>
            </Card>

            <Card>
              <Stack space="md">
                <Text variant="title" heading>
                  Card Variants
                </Text>
                <Card variant="featured">
                  <Text variant="body">Featured card — accent shadow</Text>
                </Card>
                <Card variant="ghost">
                  <Text variant="body">Ghost card — transparent background</Text>
                </Card>
              </Stack>
            </Card>

            <Card>
              <Stack space="md">
                <Text variant="title" heading>
                  Icon
                </Text>
                <Stack axis="row" space="md" align="center">
                  <Icon icon={<CheckCircle />} size="sm" label="Small icon" />
                  <Icon icon={<CheckCircle />} size="md" label="Medium icon" />
                  <Icon icon={<CheckCircle />} size="lg" label="Large icon" />
                  <Icon icon={<CheckCircle />} size="xl" label="Extra-large icon" />
                </Stack>
              </Stack>
            </Card>

            <Card>
              <Stack space="md">
                <Text variant="title" heading>
                  Input
                </Text>
                <Input label="Email" placeholder="you@example.com" helper="We won't share your email." />
                <Input label="Password" error="Password is required" placeholder="Enter password" />
              </Stack>
            </Card>

            <Card>
              <Stack space="md">
                <Text variant="title" heading>
                  QuickLinkGrid
                </Text>
                <QuickLinkGrid
                  items={[
                    { key: "checklist", title: "Checklist", subtitle: "See your next tasks", icon: <CheckCircle size={20} /> },
                    { key: "compliance", title: "Compliance", subtitle: "Review filing basics", icon: <Shield size={20} /> },
                    { key: "documents", title: "Documents", subtitle: "Generate business docs", icon: <FileText size={20} /> },
                    { key: "partners", title: "Partners", subtitle: "Explore trusted tools", icon: <Briefcase size={20} /> },
                  ]}
                  onPress={(key) => alert(`Pressed: ${key}`)}
                />
              </Stack>
            </Card>

            <Card>
              <Stack space="md">
                <Text variant="title" heading>
                  FeatureList
                </Text>
                <FeatureList
                  items={[
                    { key: "llc", label: "Free LLC formation", included: true },
                    { key: "agent", label: "Registered agent", included: true, description: "Included for the first year" },
                    { key: "upsells", label: "Hidden upsells", included: false },
                    { key: "compliance", label: "Annual compliance alerts", included: true },
                  ]}
                />
              </Stack>
            </Card>

            <Card>
              <Stack space="md">
                <Text variant="title" heading>
                  PageHeader
                </Text>
                <PageHeader
                  title="Sample Page"
                  subtitle="Cross-platform header with badge, title, subtitle, and actions."
                  badge={
                    <Text variant="caption" color={colors.brand[600]} weight="700">
                      BETA
                    </Text>
                  }
                  actions={
                    <Button size="sm" variant="secondary" onPress={() => alert("action")}>
                      Action
                    </Button>
                  }
                />
              </Stack>
            </Card>
          </Stack>
        </SharedUIThemeProvider>
      </div>
    </Layout>
  );
}

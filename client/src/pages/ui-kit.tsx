import {
  Box,
  Stack,
  Text,
  Button,
  Card,
  Icon,
  Input,
  FeatureList,
  QuickLinkGrid,
  SharedUIThemeProvider,
} from "@ventureguide/shared-ui";
import { Check, Shield, FileText, Briefcase } from "lucide-react";
import { Layout } from "@/components/layout";
import { useTheme } from "@/lib/theme";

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
                  Inputs
                </Text>
                <Input
                  label="Business name"
                  required
                  placeholder="Acme LLC"
                  helper="Use the legal name you'll register with the state."
                />
                <Input
                  label="EIN"
                  placeholder="00-0000000"
                  error="Invalid EIN format."
                />
              </Stack>
            </Card>

            <Card>
              <Stack space="md">
                <Text variant="title" heading>
                  Icon
                </Text>
                <Stack axis="row" space="md" align="center">
                  <Icon size="sm" label="sm"><Check /></Icon>
                  <Icon size="md" label="md"><Check /></Icon>
                  <Icon size="lg" label="lg"><Check /></Icon>
                  <Icon size="xl" label="xl"><Check /></Icon>
                </Stack>
              </Stack>
            </Card>

            <Card>
              <Stack space="md">
                <Text variant="title" heading>
                  QuickLinkGrid
                </Text>
                <QuickLinkGrid
                  links={[
                    { id: "compliance", title: "Compliance", subtitle: "Filing and tax", icon: <Shield />, onPress: () => undefined },
                    { id: "documents", title: "Documents", subtitle: "Generate docs", icon: <FileText />, onPress: () => undefined },
                    { id: "partners", title: "Partners", subtitle: "Trusted services", icon: <Briefcase />, onPress: () => undefined },
                  ]}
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
                    { id: "1", label: "Free formation", detail: "Competitors: $79+", supported: true },
                    { id: "2", label: "Step-by-step guidance", detail: "Competitors: upsells", supported: true },
                    { id: "3", label: "Hidden recurring fees", detail: "Competitors: yes", supported: false },
                  ]}
                />
              </Stack>
            </Card>
          </Stack>
        </SharedUIThemeProvider>
      </div>
    </Layout>
  );
}

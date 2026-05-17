import React from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import {
  useNavigation,
  type CompositeNavigationProp,
} from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import {
  Button as SharedButton,
  QuickLinkGrid,
  FeatureList,
  SharedUIThemeProvider,
  type QuickLinkItem,
  type FeatureItem,
} from "@ventureguide/shared-ui";

import {
  RootStackParamList,
  MainTabParamList,
} from "../navigation/RootNavigator";
import { VENTUREGUIDE_FEATURES, COMPETITORS } from "../shared/data";
import { useThemePreference, type Palette } from "../shared/theme";

type NavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, "Home">,
  NativeStackNavigationProp<RootStackParamList>
>;

type QuickLinkRoute = "Checklist" | "Compliance" | "Documents" | "Partners";

const VALID_QUICK_LINK_ROUTES: ReadonlySet<string> = new Set<QuickLinkRoute>([
  "Checklist",
  "Compliance",
  "Documents",
  "Partners",
]);

function isQuickLinkRoute(key: string): key is QuickLinkRoute {
  return VALID_QUICK_LINK_ROUTES.has(key);
}

interface QuickLinkEntry {
  route: QuickLinkRoute;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const QUICK_LINKS: QuickLinkEntry[] = [
  {
    route: "Checklist",
    title: "Checklist",
    subtitle: "See your next business tasks",
    icon: "checkmark-done-outline",
  },
  {
    route: "Compliance",
    title: "Compliance",
    subtitle: "Review filing and tax basics",
    icon: "shield-checkmark-outline",
  },
  {
    route: "Documents",
    title: "Documents",
    subtitle: "Generate and save business docs",
    icon: "document-text-outline",
  },
  {
    route: "Partners",
    title: "Partners",
    subtitle: "Explore trusted tools and services",
    icon: "briefcase-outline",
  },
];

/**
 * Caveat: not smoke-tested on device — the native side is structurally
 * correct but has not been verified in the Expo client. Layout drift
 * from token-based spacing vs the original pixel values is possible.
 */
export default function HomeScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { palette, isDark } = useThemePreference();
  const styles = createStyles(palette);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>Launch Your Business</Text>
        <Text style={styles.heroSubtitle}>in minutes, not weeks.</Text>
        <Text style={styles.heroDescription}>
          Practical guidance for formation, compliance, funding, and the next
          steps after launch.
        </Text>
        <SharedUIThemeProvider scheme={isDark ? "dark" : "light"}>
          <SharedButton
            size="lg"
            fullWidth
            onPress={() => navigation.navigate("Formation")}
            accessibilityLabel="Start the formation flow"
          >
            Start the Formation Flow
          </SharedButton>
        </SharedUIThemeProvider>
      </View>

      <SharedUIThemeProvider scheme={isDark ? "dark" : "light"}>
        <View style={styles.quickSection}>
          <Text style={styles.sectionTitle}>Helpful Tools</Text>
          <QuickLinkGrid
            items={QUICK_LINKS.map((item): QuickLinkItem => ({
              key: item.route,
              title: item.title,
              subtitle: item.subtitle,
              icon: <Ionicons name={item.icon} size={20} color={palette.accent} />,
            }))}
            onPress={(key) => {
              if (isQuickLinkRoute(key)) navigation.navigate(key);
            }}
          />
        </View>

        <View style={styles.features}>
          <Text style={styles.sectionTitle}>Why VentureGuide?</Text>
          <FeatureList
            items={VENTUREGUIDE_FEATURES.slice(0, 5).map((feature, i): FeatureItem => ({
              key: `feature-${i}`,
              label: feature.feature,
              description: `Competitors: ${feature.competitors}`,
              included: feature.ventureguide,
              indicator: (
                <Ionicons
                  name={feature.ventureguide ? "checkmark-circle" : "close-circle"}
                  size={24}
                  color={feature.ventureguide ? palette.success : palette.danger}
                />
              ),
            }))}
          />
        </View>
      </SharedUIThemeProvider>

      <View style={styles.competitors}>
        <Text style={styles.sectionTitle}>Compare Services</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {COMPETITORS.map((competitor) => (
            <TouchableOpacity
              key={competitor.id}
              style={styles.competitorCard}
              onPress={() =>
                navigation.navigate("CompetitorDetail", {
                  competitorId: competitor.id,
                })
              }
            >
              <View style={styles.competitorLogo}>
                <Text style={styles.competitorLogoText}>{competitor.logo}</Text>
              </View>
              <Text style={styles.competitorName}>{competitor.name}</Text>
              <Text style={styles.competitorPrice}>
                From {competitor.basicPrice}
              </Text>
              <Text style={styles.competitorRating}>{competitor.rating}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <TouchableOpacity
        style={styles.chatFab}
        onPress={() => navigation.navigate("Chat")}
      >
        <Ionicons name="chatbubble-ellipses" size={24} color="#fff" />
      </TouchableOpacity>
    </ScrollView>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: palette.background,
    },
    content: {
      paddingBottom: 32,
    },
    hero: {
      backgroundColor: palette.header,
      padding: 24,
      paddingTop: 40,
      paddingBottom: 40,
    },
    heroTitle: {
      fontSize: 32,
      fontWeight: "bold",
      color: palette.headerText,
      marginBottom: 8,
    },
    heroSubtitle: {
      fontSize: 24,
      color: "#94a3b8",
      marginBottom: 16,
    },
    heroDescription: {
      fontSize: 16,
      color: "#cbd5e1",
      marginBottom: 24,
      lineHeight: 24,
    },
    quickSection: {
      padding: 20,
    },
    features: {
      padding: 20,
      paddingTop: 0,
    },
    sectionTitle: {
      fontSize: 20,
      fontWeight: "bold",
      color: palette.text,
      marginBottom: 16,
    },
    competitors: {
      padding: 20,
      paddingTop: 0,
    },
    competitorCard: {
      backgroundColor: palette.surface,
      padding: 16,
      borderRadius: 12,
      marginRight: 12,
      width: 150,
      alignItems: "center",
      borderWidth: 1,
      borderColor: palette.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    competitorLogo: {
      width: 50,
      height: 50,
      borderRadius: 25,
      backgroundColor: palette.elevated,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 12,
    },
    competitorLogoText: {
      fontSize: 18,
      fontWeight: "bold",
      color: palette.subtext,
    },
    competitorName: {
      fontSize: 14,
      fontWeight: "600",
      color: palette.text,
      textAlign: "center",
      marginBottom: 4,
    },
    competitorPrice: {
      fontSize: 16,
      fontWeight: "bold",
      color: palette.success,
      marginBottom: 4,
    },
    competitorRating: {
      fontSize: 12,
      color: palette.subtext,
    },
    chatFab: {
      position: "absolute",
      right: 20,
      bottom: 20,
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: palette.accent,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 8,
    },
  });

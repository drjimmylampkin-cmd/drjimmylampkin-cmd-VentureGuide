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

const QUICK_LINKS: Array<{
  route: QuickLinkRoute;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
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

export default function HomeScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { palette } = useThemePreference();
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
        <TouchableOpacity
          style={styles.ctaButton}
          onPress={() => navigation.navigate("Formation")}
        >
          <Text style={styles.ctaButtonText}>Start the Formation Flow</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.quickSection}>
        <Text style={styles.sectionTitle}>Helpful Tools</Text>
        <View style={styles.quickGrid}>
          {QUICK_LINKS.map((item) => (
            <TouchableOpacity
              key={item.route}
              style={styles.quickCard}
              onPress={() => navigation.navigate(item.route)}
            >
              <View style={styles.quickIconWrap}>
                <Ionicons name={item.icon} size={20} color={palette.accent} />
              </View>
              <Text style={styles.quickTitle}>{item.title}</Text>
              <Text style={styles.quickSubtitle}>{item.subtitle}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.features}>
        <Text style={styles.sectionTitle}>Why VentureGuide?</Text>
        {VENTUREGUIDE_FEATURES.slice(0, 5).map((feature, index) => (
          <View key={index} style={styles.featureItem}>
            <Ionicons
              name={feature.ventureguide ? "checkmark-circle" : "close-circle"}
              size={24}
              color={feature.ventureguide ? palette.success : palette.danger}
            />
            <View style={styles.featureText}>
              <Text style={styles.featureName}>{feature.feature}</Text>
              <Text style={styles.featureCompare}>
                Competitors: {feature.competitors}
              </Text>
            </View>
          </View>
        ))}
      </View>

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
    ctaButton: {
      backgroundColor: palette.accent,
      paddingVertical: 16,
      paddingHorizontal: 32,
      borderRadius: 8,
      alignItems: "center",
    },
    ctaButtonText: {
      color: "#fff",
      fontSize: 18,
      fontWeight: "bold",
    },
    quickSection: {
      padding: 20,
    },
    quickGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
    },
    quickCard: {
      width: "47%",
      backgroundColor: palette.surface,
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: palette.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.08,
      shadowRadius: 2,
      elevation: 2,
    },
    quickIconWrap: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: palette.accentSoft,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 10,
    },
    quickTitle: {
      fontSize: 15,
      fontWeight: "700",
      color: palette.text,
      marginBottom: 4,
    },
    quickSubtitle: {
      fontSize: 12,
      lineHeight: 17,
      color: palette.subtext,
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
    featureItem: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: palette.surface,
      padding: 16,
      borderRadius: 8,
      marginBottom: 12,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 2,
      elevation: 2,
    },
    featureText: {
      marginLeft: 12,
      flex: 1,
    },
    featureName: {
      fontSize: 16,
      fontWeight: "600",
      color: palette.text,
    },
    featureCompare: {
      fontSize: 14,
      color: palette.subtext,
      marginTop: 4,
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

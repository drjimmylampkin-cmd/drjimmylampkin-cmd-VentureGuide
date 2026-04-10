import React from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Linking,
  TouchableOpacity,
} from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";

import { RootStackParamList } from "../navigation/RootNavigator";
import { FORMATION_STEPS } from "../shared/data";

type StepDetailRouteProp = RouteProp<RootStackParamList, "StepDetail">;

const STEP_DETAILS: Record<
  number,
  {
    whyImportant: string;
    howTo: string[];
    resources: { name: string; url: string }[];
  }
> = {
  1: {
    whyImportant:
      "Your business name is your first impression. A low-risk, generic name helps avoid trademark issues and provides flexibility as your business grows.",
    howTo: [
      "Choose generic suffixes like Management, Consulting, Logistics, or Enterprises",
      "Avoid trademarked terms or famous brand names",
      "Keep it professional and easy to spell",
      "Consider how it sounds when spoken",
    ],
    resources: [
      {
        name: "USPTO Trademark Search",
        url: "https://www.uspto.gov/trademarks/search",
      },
    ],
  },
  2: {
    whyImportant:
      "Checking name availability prevents legal issues and ensures you can register in your chosen state.",
    howTo: [
      "Search your state Secretary of State database",
      "Check USPTO trademark database",
      "Search domain availability",
      "Check social media handles",
    ],
    resources: [
      {
        name: "USPTO Trademark Search",
        url: "https://www.uspto.gov/trademarks/search",
      },
    ],
  },
  3: {
    whyImportant:
      "Your formation state affects taxes, privacy, and annual requirements. Starting in your home state is usually simplest.",
    howTo: [
      "Start with your home state for simplicity",
      "Consider Wyoming, Delaware, or Nevada for holding companies",
      "Compare annual fees and franchise taxes",
      "Check privacy protections if important to you",
    ],
    resources: [
      {
        name: "SBA State Guide",
        url: "https://www.sba.gov/business-guide/launch-your-business/choose-business-structure",
      },
    ],
  },
  4: {
    whyImportant:
      "A proper business address establishes credibility and separates personal from business matters.",
    howTo: [
      "Never use a PO Box for formation",
      "Avoid residential addresses for privacy",
      "Consider a virtual office or registered agent address",
      "Ensure the address can receive legal mail",
    ],
    resources: [],
  },
  5: {
    whyImportant:
      "NAICS codes classify your business for government statistics and some financing applications.",
    howTo: [
      "Use generic codes for flexibility: 551112, 523920, 541611",
      "Choose based on primary business activity",
      "You can have multiple NAICS codes",
      "This can be updated later if needed",
    ],
    resources: [
      { name: "NAICS Code Lookup", url: "https://www.naics.com/search/" },
    ],
  },
  6: {
    whyImportant:
      "A professional email builds credibility and keeps business communications separate.",
    howTo: [
      "Use your business domain (yourname@yourbusiness.com)",
      "Set up through Google Workspace, Microsoft 365, or GoDaddy",
      "Create role-based emails (info@, support@, etc.)",
      "Forward to personal email initially if needed",
    ],
    resources: [
      { name: "Google Workspace", url: "https://workspace.google.com" },
    ],
  },
  7: {
    whyImportant:
      "411 directory listing helps establish business legitimacy for credit applications and verifications.",
    howTo: [
      "List your business in 411 directory assistance",
      "Ensure consistent business name and phone",
      "This helps with business credit building",
      "Required by some lenders and creditors",
    ],
    resources: [],
  },
  8: {
    whyImportant:
      "A separate business bank account is essential for liability protection and clean financial records.",
    howTo: [
      "Choose a business-friendly bank (Mercury, Relay, Bluevine)",
      "Bring your EIN, formation documents, and operating agreement",
      "Look for no-fee or low-fee options",
      "Consider banks that offer business credit",
    ],
    resources: [
      { name: "Mercury Banking", url: "https://mercury.com" },
      { name: "Relay Banking", url: "https://relayfi.com" },
    ],
  },
};

export default function StepDetailScreen() {
  const route = useRoute<StepDetailRouteProp>();
  const step = FORMATION_STEPS.find((s) => s.id === route.params.stepId);
  const details = STEP_DETAILS[route.params.stepId];

  if (!step || !details) {
    return (
      <View style={styles.container}>
        <Text>Step not found</Text>
      </View>
    );
  }

  const handleOpenResource = async (url: string) => {
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.stepNumber}>
          <Text style={styles.stepNumberText}>{step.id}</Text>
        </View>
        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.description}>{step.description}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Why It's Important</Text>
        <Text style={styles.sectionText}>{details.whyImportant}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>How To Do It</Text>
        {details.howTo.map((item, index) => (
          <View key={index} style={styles.howToItem}>
            <View style={styles.howToNumber}>
              <Text style={styles.howToNumberText}>{index + 1}</Text>
            </View>
            <Text style={styles.howToText}>{item}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Tips</Text>
        {step.tips.map((tip, index) => (
          <View key={index} style={styles.tipItem}>
            <Ionicons name="bulb" size={20} color="#f59e0b" />
            <Text style={styles.tipText}>{tip}</Text>
          </View>
        ))}
      </View>

      {details.resources.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Resources</Text>
          {details.resources.map((resource, index) => (
            <TouchableOpacity
              key={index}
              style={styles.resourceItem}
              onPress={() => handleOpenResource(resource.url)}
            >
              <Ionicons name="link" size={20} color="#3b82f6" />
              <Text style={styles.resourceText}>{resource.name}</Text>
              <Ionicons name="open-outline" size={16} color="#64748b" />
            </TouchableOpacity>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  header: {
    backgroundColor: "#1e3a5f",
    padding: 24,
    alignItems: "center",
  },
  stepNumber: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#3b82f6",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  stepNumberText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 8,
    textAlign: "center",
  },
  description: {
    fontSize: 16,
    color: "#94a3b8",
    textAlign: "center",
  },
  section: {
    backgroundColor: "#fff",
    padding: 20,
    marginTop: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1e293b",
    marginBottom: 16,
  },
  sectionText: {
    fontSize: 16,
    color: "#64748b",
    lineHeight: 24,
  },
  howToItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  howToNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#eff6ff",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  howToNumberText: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#3b82f6",
  },
  howToText: {
    fontSize: 16,
    color: "#1e293b",
    flex: 1,
    lineHeight: 24,
  },
  tipItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fef3c7",
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  tipText: {
    fontSize: 14,
    color: "#92400e",
    marginLeft: 12,
    flex: 1,
  },
  resourceItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  resourceText: {
    fontSize: 16,
    color: "#3b82f6",
    marginLeft: 12,
    flex: 1,
  },
});

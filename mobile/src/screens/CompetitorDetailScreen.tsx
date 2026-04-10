import React from "react";
import { View, Text, ScrollView, StyleSheet } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";

import { RootStackParamList } from "../navigation/RootNavigator";
import { COMPETITORS } from "../shared/data";

type CompetitorDetailRouteProp = RouteProp<
  RootStackParamList,
  "CompetitorDetail"
>;

export default function CompetitorDetailScreen() {
  const route = useRoute<CompetitorDetailRouteProp>();
  const competitor = COMPETITORS.find(
    (c) => c.id === route.params.competitorId,
  );

  if (!competitor) {
    return (
      <View style={styles.container}>
        <Text>Competitor not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.logo}>
          <Text style={styles.logoText}>{competitor.logo}</Text>
        </View>
        <Text style={styles.name}>{competitor.name}</Text>
        <Text style={styles.founded}>Founded {competitor.founded}</Text>
        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{competitor.companiesFormed}</Text>
            <Text style={styles.statLabel}>Companies Formed</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{competitor.rating}</Text>
            <Text style={styles.statLabel}>Rating</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Pricing</Text>
        <View style={styles.pricingGrid}>
          <View style={styles.pricingItem}>
            <Text style={styles.pricingLabel}>Basic</Text>
            <Text style={styles.pricingValue}>{competitor.basicPrice}</Text>
          </View>
          <View style={styles.pricingItem}>
            <Text style={styles.pricingLabel}>Pro</Text>
            <Text style={styles.pricingValue}>{competitor.proPrice}</Text>
          </View>
          <View style={styles.pricingItem}>
            <Text style={styles.pricingLabel}>Premium</Text>
            <Text style={styles.pricingValue}>{competitor.premiumPrice}</Text>
          </View>
          <View style={styles.pricingItem}>
            <Text style={styles.pricingLabel}>Registered Agent</Text>
            <Text style={styles.pricingValue}>
              {competitor.registeredAgent}
            </Text>
          </View>
        </View>
        <Text style={styles.processingTime}>
          Processing: {competitor.processingTime}
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Pros</Text>
        {competitor.pros.map((pro, index) => (
          <View key={index} style={styles.listItem}>
            <Ionicons name="checkmark-circle" size={20} color="#22c55e" />
            <Text style={styles.listText}>{pro}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Cons</Text>
        {competitor.cons.map((con, index) => (
          <View key={index} style={styles.listItem}>
            <Ionicons name="close-circle" size={20} color="#ef4444" />
            <Text style={styles.listText}>{con}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Best For</Text>
        <Text style={styles.bestFor}>{competitor.bestFor}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  header: {
    backgroundColor: "#fff",
    padding: 24,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  logo: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#e2e8f0",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  logoText: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#475569",
  },
  name: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1e293b",
    marginBottom: 4,
  },
  founded: {
    fontSize: 14,
    color: "#64748b",
    marginBottom: 20,
  },
  stats: {
    flexDirection: "row",
    justifyContent: "space-around",
    width: "100%",
  },
  stat: {
    alignItems: "center",
  },
  statValue: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1e293b",
  },
  statLabel: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 4,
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
  pricingGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -8,
  },
  pricingItem: {
    width: "50%",
    paddingHorizontal: 8,
    marginBottom: 16,
  },
  pricingLabel: {
    fontSize: 14,
    color: "#64748b",
    marginBottom: 4,
  },
  pricingValue: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#22c55e",
  },
  processingTime: {
    fontSize: 14,
    color: "#64748b",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  listText: {
    fontSize: 16,
    color: "#1e293b",
    marginLeft: 12,
    flex: 1,
  },
  bestFor: {
    fontSize: 16,
    color: "#64748b",
    lineHeight: 24,
    backgroundColor: "#f1f5f9",
    padding: 16,
    borderRadius: 8,
  },
});

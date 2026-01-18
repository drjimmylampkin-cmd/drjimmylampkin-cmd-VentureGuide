import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const FUNDING_OPTIONS = [
  {
    id: 'mercury',
    name: 'Mercury',
    type: 'Business Banking',
    description: 'Free business banking for startups. No fees, no minimum balance.',
    features: ['No monthly fees', 'No minimum balance', 'Virtual cards', 'API access'],
    url: 'https://mercury.com',
    recommended: true,
  },
  {
    id: 'relay',
    name: 'Relay',
    type: 'Business Banking',
    description: 'No-fee online business banking with profit-first features.',
    features: ['No hidden fees', 'Multiple accounts', 'Team access', 'Auto-transfers'],
    url: 'https://relayfi.com',
    recommended: true,
  },
  {
    id: 'bluevine',
    name: 'Bluevine',
    type: 'Banking + Credit',
    description: 'Business checking with interest and access to credit lines.',
    features: ['2.0% APY on balances', 'Line of credit up to $250K', 'No monthly fees'],
    url: 'https://bluevine.com',
    recommended: false,
  },
  {
    id: 'ramp',
    name: 'Ramp',
    type: 'Corporate Card',
    description: 'Corporate cards with built-in spend management and 1.5% cashback.',
    features: ['1.5% cashback', 'Expense management', 'Automated accounting', 'No personal guarantee'],
    url: 'https://ramp.com',
    recommended: true,
  },
  {
    id: 'brex',
    name: 'Brex',
    type: 'Corporate Card',
    description: 'Corporate card for startups with no personal guarantee required.',
    features: ['No personal guarantee', 'Rewards on SaaS', 'Travel perks', 'Integrated bill pay'],
    url: 'https://brex.com',
    recommended: false,
  },
  {
    id: 'sba-loan',
    name: 'SBA Loans',
    type: 'Government Loan',
    description: 'Government-backed loans with favorable terms for small businesses.',
    features: ['Low interest rates', 'Long repayment terms', 'Various programs', 'Disaster relief'],
    url: 'https://sba.gov/funding-programs/loans',
    recommended: false,
  },
  {
    id: 'kiva',
    name: 'Kiva',
    type: 'Crowdfunding',
    description: '0% interest microloans up to $15,000 funded by the community.',
    features: ['0% interest', 'No credit check', 'Community funded', 'Up to $15K'],
    url: 'https://kiva.org/borrow',
    recommended: true,
  },
  {
    id: 'nav',
    name: 'Nav',
    type: 'Credit Marketplace',
    description: 'Compare business credit options and monitor your business credit.',
    features: ['Credit monitoring', 'Loan matching', 'Free credit scores', 'Funding options'],
    url: 'https://nav.com',
    recommended: false,
  },
  {
    id: 'fundbox',
    name: 'Fundbox',
    type: 'Line of Credit',
    description: 'Flexible business line of credit with fast approval.',
    features: ['Fast approval', 'Flexible payments', 'No hidden fees', 'Up to $150K'],
    url: 'https://fundbox.com',
    recommended: false,
  },
];

const typeColors: Record<string, string> = {
  'Business Banking': '#3b82f6',
  'Banking + Credit': '#8b5cf6',
  'Corporate Card': '#10b981',
  'Government Loan': '#f59e0b',
  'Crowdfunding': '#ec4899',
  'Credit Marketplace': '#06b6d4',
  'Line of Credit': '#6366f1',
};

export default function FundingScreen() {
  const handleOpenFunding = async (url: string) => {
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Funding & Banking</Text>
        <Text style={styles.subtitle}>
          Banking, credit, and funding options to power your business growth.
        </Text>
      </View>

      <View style={styles.optionsList}>
        {FUNDING_OPTIONS.map((option) => (
          <TouchableOpacity
            key={option.id}
            style={styles.optionCard}
            onPress={() => handleOpenFunding(option.url)}
          >
            <View style={styles.optionHeader}>
              <View style={styles.optionTitleRow}>
                <Text style={styles.optionName}>{option.name}</Text>
                {option.recommended && (
                  <View style={styles.recommendedBadge}>
                    <Text style={styles.recommendedText}>Recommended</Text>
                  </View>
                )}
              </View>
              <View
                style={[
                  styles.typeBadge,
                  { backgroundColor: typeColors[option.type] + '20' },
                ]}
              >
                <Text
                  style={[
                    styles.typeText,
                    { color: typeColors[option.type] },
                  ]}
                >
                  {option.type}
                </Text>
              </View>
            </View>

            <Text style={styles.optionDescription}>{option.description}</Text>

            <View style={styles.features}>
              {option.features.map((feature, index) => (
                <View key={index} style={styles.featureItem}>
                  <Ionicons name="checkmark-circle" size={14} color="#22c55e" />
                  <Text style={styles.featureText}>{feature}</Text>
                </View>
              ))}
            </View>

            <View style={styles.openLink}>
              <Text style={styles.openLinkText}>Learn more</Text>
              <Ionicons name="open-outline" size={16} color="#3b82f6" />
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#64748b',
    lineHeight: 24,
  },
  optionsList: {
    padding: 20,
  },
  optionCard: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  optionHeader: {
    marginBottom: 12,
  },
  optionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  optionName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    marginRight: 8,
  },
  recommendedBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  recommendedText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#16a34a',
  },
  typeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  typeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  optionDescription: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
    marginBottom: 12,
  },
  features: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
    marginBottom: 4,
  },
  featureText: {
    fontSize: 12,
    color: '#64748b',
    marginLeft: 4,
  },
  openLink: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  openLinkText: {
    fontSize: 14,
    color: '#3b82f6',
    fontWeight: '600',
    marginRight: 4,
  },
});

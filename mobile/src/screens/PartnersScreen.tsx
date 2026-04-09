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

const PARTNERS = [
  {
    id: 'mercury',
    name: 'Mercury',
    category: 'Business Banking',
    description: 'Free business banking built for startups. No fees, no minimum balance, with virtual cards and an API.',
    url: 'https://mercury.com',
    icon: 'card' as const,
    recommended: true,
  },
  {
    id: 'relay',
    name: 'Relay',
    category: 'Business Banking',
    description: 'No-fee online business banking with profit-first budgeting features and team access.',
    url: 'https://relayfi.com',
    icon: 'wallet' as const,
    recommended: true,
  },
  {
    id: 'ramp',
    name: 'Ramp',
    category: 'Corporate Card',
    description: 'Corporate cards with built-in spend management, 1.5% cashback, and automated accounting.',
    url: 'https://ramp.com',
    icon: 'cash' as const,
    recommended: true,
  },
  {
    id: 'kiva',
    name: 'Kiva',
    category: 'Crowdfunding',
    description: '0% interest microloans up to $15,000 funded by the community — no credit check required.',
    url: 'https://kiva.org/borrow',
    icon: 'heart' as const,
    recommended: true,
  },
  {
    id: 'northwest',
    name: 'Northwest Registered Agent',
    category: 'Registered Agent',
    description: 'Affordable registered agent service with private address and expert support.',
    url: 'https://northwestregisteredagent.com',
    icon: 'shield-checkmark' as const,
    recommended: true,
  },
  {
    id: 'gusto',
    name: 'Gusto',
    category: 'Payroll & HR',
    description: 'Full-service payroll, benefits, and HR tools for small businesses.',
    url: 'https://gusto.com',
    icon: 'people' as const,
    recommended: false,
  },
  {
    id: 'hurdlr',
    name: 'Hurdlr',
    category: 'Accounting',
    description: 'Automatic expense tracking, mileage tracking, and tax estimates for entrepreneurs.',
    url: 'https://hurdlr.com',
    icon: 'calculator' as const,
    recommended: false,
  },
  {
    id: 'incfile',
    name: 'Incfile',
    category: 'Formation',
    description: 'Affordable LLC and corporation formation service with a free registered agent year.',
    url: 'https://incfile.com',
    icon: 'business' as const,
    recommended: false,
  },
];

const categoryColors: Record<string, string> = {
  'Business Banking': '#3b82f6',
  'Corporate Card': '#10b981',
  'Crowdfunding': '#f59e0b',
  'Registered Agent': '#8b5cf6',
  'Payroll & HR': '#ef4444',
  'Accounting': '#0ea5e9',
  'Formation': '#6366f1',
};

export default function PartnersScreen() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Partner Tools</Text>
      <Text style={styles.subheading}>
        Vetted services and tools recommended for new business owners.
      </Text>

      {PARTNERS.map((partner) => (
        <View key={partner.id} style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconContainer, { backgroundColor: `${categoryColors[partner.category] ?? '#64748b'}20` }]}>
              <Ionicons name={partner.icon} size={22} color={categoryColors[partner.category] ?? '#64748b'} />
            </View>
            <View style={styles.cardInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.cardName}>{partner.name}</Text>
                {partner.recommended && (
                  <View style={styles.recommendedBadge}>
                    <Text style={styles.recommendedText}>Recommended</Text>
                  </View>
                )}
              </View>
              <View style={[styles.badge, { backgroundColor: `${categoryColors[partner.category] ?? '#64748b'}20` }]}>
                <Text style={[styles.badgeText, { color: categoryColors[partner.category] ?? '#64748b' }]}>
                  {partner.category}
                </Text>
              </View>
            </View>
          </View>
          <Text style={styles.cardDescription}>{partner.description}</Text>
          <TouchableOpacity
            style={styles.visitButton}
            onPress={() => Linking.openURL(partner.url)}
            accessibilityLabel={`Visit ${partner.name}`}
          >
            <Text style={styles.visitButtonText}>Visit {partner.name}</Text>
            <Ionicons name="open-outline" size={14} color="#fff" />
          </TouchableOpacity>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 32 },
  heading: { fontSize: 24, fontWeight: 'bold', color: '#1e293b', marginBottom: 8 },
  subheading: { fontSize: 14, color: '#64748b', marginBottom: 20, lineHeight: 20 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  iconContainer: { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  cardInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' },
  cardName: { fontSize: 15, fontWeight: '700', color: '#1e293b' },
  recommendedBadge: { backgroundColor: '#ecfdf5', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  recommendedText: { fontSize: 10, fontWeight: '700', color: '#059669' },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  cardDescription: { fontSize: 13, color: '#475569', lineHeight: 19, marginBottom: 12 },
  visitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#1e3a5f',
    borderRadius: 8,
    paddingVertical: 10,
  },
  visitButtonText: { fontSize: 13, fontWeight: '700', color: '#fff' },
});

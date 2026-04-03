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

const COMPLIANCE_ITEMS = [
  {
    id: 'ein',
    title: 'Obtain an EIN',
    description: 'Apply for a free Employer Identification Number from the IRS.',
    url: 'https://www.irs.gov/businesses/small-businesses-self-employed/apply-for-an-employer-identification-number-ein-online',
    icon: 'document-text' as const,
    category: 'Federal',
  },
  {
    id: 'registered-agent',
    title: 'Appoint a Registered Agent',
    description: 'Every LLC/Corp must have a registered agent in the state of formation.',
    url: 'https://www.sba.gov/business-guide/launch-your-business/choose-business-structure',
    icon: 'person' as const,
    category: 'State',
  },
  {
    id: 'annual-report',
    title: 'File Annual Report',
    description: 'Most states require an annual or biennial report to keep your entity in good standing.',
    url: 'https://www.sba.gov/business-guide/manage-your-business/stay-legally-compliant',
    icon: 'calendar' as const,
    category: 'State',
  },
  {
    id: 'business-license',
    title: 'Obtain Business License',
    description: 'Check your city and county requirements for a general business license.',
    url: 'https://www.sba.gov/business-guide/launch-your-business/apply-licenses-permits',
    icon: 'ribbon' as const,
    category: 'Local',
  },
  {
    id: 'operating-agreement',
    title: 'Draft Operating Agreement',
    description: 'An operating agreement governs how your LLC is run. Required in some states.',
    url: 'https://www.sba.gov/business-guide',
    icon: 'document' as const,
    category: 'Legal',
  },
  {
    id: 'boir',
    title: 'FinCEN Beneficial Ownership Report',
    description: 'Most small businesses must file a Beneficial Ownership Information Report with FinCEN.',
    url: 'https://www.fincen.gov/boi',
    icon: 'shield-checkmark' as const,
    category: 'Federal',
  },
];

const categoryColors: Record<string, string> = {
  Federal: '#3b82f6',
  State: '#8b5cf6',
  Local: '#10b981',
  Legal: '#f59e0b',
};

export default function ComplianceScreen() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Compliance Checklist</Text>
      <Text style={styles.subheading}>
        Keep your business in good standing with these key requirements.
      </Text>

      {COMPLIANCE_ITEMS.map((item) => (
        <View key={item.id} style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconContainer, { backgroundColor: `${categoryColors[item.category]}20` }]}>
              <Ionicons name={item.icon} size={22} color={categoryColors[item.category] ?? '#64748b'} />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <View style={[styles.badge, { backgroundColor: `${categoryColors[item.category]}20` }]}>
                <Text style={[styles.badgeText, { color: categoryColors[item.category] ?? '#64748b' }]}>
                  {item.category}
                </Text>
              </View>
            </View>
          </View>
          <Text style={styles.cardDescription}>{item.description}</Text>
          <TouchableOpacity
            style={styles.learnMore}
            onPress={() => Linking.openURL(item.url)}
            accessibilityLabel={`Learn more about ${item.title}`}
          >
            <Text style={styles.learnMoreText}>Learn more</Text>
            <Ionicons name="arrow-forward" size={14} color="#1e3a5f" />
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
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#1e293b', marginBottom: 4 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  cardDescription: { fontSize: 13, color: '#475569', lineHeight: 19, marginBottom: 10 },
  learnMore: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  learnMoreText: { fontSize: 13, fontWeight: '600', color: '#1e3a5f' },
});

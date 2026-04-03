import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const DOCUMENT_TEMPLATES = [
  {
    id: 'operating-agreement',
    name: 'LLC Operating Agreement',
    description: 'Govern how your LLC is managed, profit is distributed, and decisions are made.',
    category: 'Formation',
    icon: 'document-text' as const,
  },
  {
    id: 'nda',
    name: 'Non-Disclosure Agreement',
    description: 'Protect confidential information shared with employees, contractors, or partners.',
    category: 'Legal',
    icon: 'lock-closed' as const,
  },
  {
    id: 'bylaws',
    name: 'Corporate Bylaws',
    description: 'Define rules for your corporation\'s governance, meetings, and officer roles.',
    category: 'Formation',
    icon: 'library' as const,
  },
  {
    id: 'independent-contractor',
    name: 'Independent Contractor Agreement',
    description: 'Define the scope of work, payment terms, and IP ownership for freelancers.',
    category: 'Employment',
    icon: 'people' as const,
  },
  {
    id: 'privacy-policy',
    name: 'Privacy Policy',
    description: 'Required for websites and apps that collect user data.',
    category: 'Compliance',
    icon: 'shield-checkmark' as const,
  },
  {
    id: 'business-plan',
    name: 'Business Plan',
    description: 'Comprehensive plan covering your market, strategy, financials, and operations.',
    category: 'Planning',
    icon: 'bar-chart' as const,
  },
];

const categoryColors: Record<string, string> = {
  Formation: '#3b82f6',
  Legal: '#8b5cf6',
  Employment: '#10b981',
  Compliance: '#f59e0b',
  Planning: '#ef4444',
};

export default function DocumentsScreen() {
  const handleGenerate = (docName: string) => {
    Alert.alert(
      'Open in Browser',
      `Generate "${docName}" using the full VentureGuide web app for the best experience.`,
      [{ text: 'OK' }]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Document Templates</Text>
      <Text style={styles.subheading}>
        AI-powered legal document generation. Tap a template to get started.
      </Text>

      {DOCUMENT_TEMPLATES.map((doc) => (
        <TouchableOpacity
          key={doc.id}
          style={styles.card}
          onPress={() => handleGenerate(doc.name)}
          accessibilityLabel={`Generate ${doc.name}`}
        >
          <View style={styles.cardHeader}>
            <View style={[styles.iconContainer, { backgroundColor: `${categoryColors[doc.category]}20` }]}>
              <Ionicons name={doc.icon} size={22} color={categoryColors[doc.category] ?? '#64748b'} />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitle}>{doc.name}</Text>
              <View style={[styles.badge, { backgroundColor: `${categoryColors[doc.category]}20` }]}>
                <Text style={[styles.badgeText, { color: categoryColors[doc.category] ?? '#64748b' }]}>
                  {doc.category}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
          </View>
          <Text style={styles.cardDescription}>{doc.description}</Text>
        </TouchableOpacity>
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
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  iconContainer: { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  cardInfo: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#1e293b', marginBottom: 4 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  cardDescription: { fontSize: 13, color: '#475569', lineHeight: 19 },
});

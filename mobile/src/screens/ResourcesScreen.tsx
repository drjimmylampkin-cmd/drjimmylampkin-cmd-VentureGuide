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

const RESOURCES = [
  {
    id: 'irs-ein',
    title: 'IRS EIN Application',
    description: 'Get your Employer Identification Number for free directly from the IRS.',
    url: 'https://www.irs.gov/businesses/small-businesses-self-employed/apply-for-an-employer-identification-number-ein-online',
    icon: 'document-text',
    category: 'Government',
  },
  {
    id: 'sba',
    title: 'SBA Business Guide',
    description: 'Official Small Business Administration guide to starting and growing your business.',
    url: 'https://www.sba.gov/business-guide',
    icon: 'business',
    category: 'Government',
  },
  {
    id: 'score',
    title: 'SCORE Free Mentoring',
    description: 'Get free business mentoring from experienced entrepreneurs.',
    url: 'https://www.score.org',
    icon: 'people',
    category: 'Mentoring',
  },
  {
    id: 'uspto',
    title: 'USPTO Trademark Search',
    description: 'Search existing trademarks to avoid conflicts with your business name.',
    url: 'https://www.uspto.gov/trademarks/search',
    icon: 'search',
    category: 'Legal',
  },
  {
    id: 'state-sos',
    title: 'State Business Registration',
    description: 'Find your state Secretary of State website for business registration.',
    url: 'https://www.sba.gov/business-guide/launch-your-business/register-your-business',
    icon: 'flag',
    category: 'Government',
  },
  {
    id: 'naics',
    title: 'NAICS Code Lookup',
    description: 'Find the right industry classification code for your business.',
    url: 'https://www.naics.com/search/',
    icon: 'grid',
    category: 'Classification',
  },
  {
    id: 'irs-structures',
    title: 'IRS Business Structures',
    description: 'Learn about different business entity types and their tax implications.',
    url: 'https://www.irs.gov/businesses/small-businesses-self-employed/business-structures',
    icon: 'layers',
    category: 'Tax',
  },
  {
    id: 'sbdc',
    title: 'Small Business Development Centers',
    description: 'Find free local business consulting and training resources.',
    url: 'https://americassbdc.org',
    icon: 'school',
    category: 'Training',
  },
  {
    id: 'grants',
    title: 'Grants.gov',
    description: 'Search for federal grants available for your business.',
    url: 'https://www.grants.gov',
    icon: 'cash',
    category: 'Funding',
  },
];

const categoryColors: Record<string, string> = {
  Government: '#3b82f6',
  Mentoring: '#8b5cf6',
  Legal: '#ef4444',
  Classification: '#22c55e',
  Tax: '#f59e0b',
  Training: '#06b6d4',
  Funding: '#10b981',
};

export default function ResourcesScreen() {
  const handleOpenResource = async (url: string) => {
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Business Resources</Text>
        <Text style={styles.subtitle}>
          Free tools and guides to help you launch and grow your business.
        </Text>
      </View>

      <View style={styles.resourcesList}>
        {RESOURCES.map((resource) => (
          <TouchableOpacity
            key={resource.id}
            style={styles.resourceCard}
            onPress={() => handleOpenResource(resource.url)}
          >
            <View
              style={[
                styles.iconContainer,
                { backgroundColor: categoryColors[resource.category] + '20' },
              ]}
            >
              <Ionicons
                name={resource.icon as any}
                size={24}
                color={categoryColors[resource.category]}
              />
            </View>
            <View style={styles.resourceContent}>
              <View style={styles.resourceHeader}>
                <Text style={styles.resourceTitle}>{resource.title}</Text>
                <View
                  style={[
                    styles.categoryBadge,
                    { backgroundColor: categoryColors[resource.category] + '20' },
                  ]}
                >
                  <Text
                    style={[
                      styles.categoryText,
                      { color: categoryColors[resource.category] },
                    ]}
                  >
                    {resource.category}
                  </Text>
                </View>
              </View>
              <Text style={styles.resourceDescription}>{resource.description}</Text>
            </View>
            <Ionicons name="open-outline" size={20} color="#64748b" />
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
  resourcesList: {
    padding: 20,
  },
  resourceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  resourceContent: {
    flex: 1,
  },
  resourceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: 4,
  },
  resourceTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginRight: 8,
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: '600',
  },
  resourceDescription: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
  },
});

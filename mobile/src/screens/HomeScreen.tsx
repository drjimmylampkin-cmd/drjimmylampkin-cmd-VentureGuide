import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { RootStackParamList } from '../navigation/RootNavigator';
import { VENTUREGUIDE_FEATURES, COMPETITORS } from '../shared/data';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function HomeScreen() {
  const navigation = useNavigation<NavigationProp>();

  return (
    <ScrollView style={styles.container}>
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>Launch Your Business</Text>
        <Text style={styles.heroSubtitle}>in minutes, not weeks.</Text>
        <Text style={styles.heroDescription}>
          The all-in-one platform for business formation, compliance, and banking.
        </Text>
        <TouchableOpacity
          style={styles.ctaButton}
          onPress={() => navigation.navigate('Chat')}
        >
          <Text style={styles.ctaButtonText}>Get Started Free</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.features}>
        <Text style={styles.sectionTitle}>Why VentureGuide?</Text>
        {VENTUREGUIDE_FEATURES.slice(0, 5).map((feature, index) => (
          <View key={index} style={styles.featureItem}>
            <Ionicons
              name={feature.ventureguide ? 'checkmark-circle' : 'close-circle'}
              size={24}
              color={feature.ventureguide ? '#22c55e' : '#ef4444'}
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
                navigation.navigate('CompetitorDetail', {
                  competitorId: competitor.id,
                })
              }
            >
              <View style={styles.competitorLogo}>
                <Text style={styles.competitorLogoText}>{competitor.logo}</Text>
              </View>
              <Text style={styles.competitorName}>{competitor.name}</Text>
              <Text style={styles.competitorPrice}>From {competitor.basicPrice}</Text>
              <Text style={styles.competitorRating}>{competitor.rating}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <TouchableOpacity
        style={styles.chatFab}
        onPress={() => navigation.navigate('Chat')}
      >
        <Ionicons name="chatbubble-ellipses" size={24} color="#fff" />
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  hero: {
    backgroundColor: '#1e3a5f',
    padding: 24,
    paddingTop: 40,
    paddingBottom: 40,
  },
  heroTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 24,
    color: '#94a3b8',
    marginBottom: 16,
  },
  heroDescription: {
    fontSize: 16,
    color: '#cbd5e1',
    marginBottom: 24,
    lineHeight: 24,
  },
  ctaButton: {
    backgroundColor: '#3b82f6',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 8,
    alignItems: 'center',
  },
  ctaButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  features: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 16,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
    shadowColor: '#000',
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
    fontWeight: '600',
    color: '#1e293b',
  },
  featureCompare: {
    fontSize: 14,
    color: '#64748b',
    marginTop: 4,
  },
  competitors: {
    padding: 20,
    paddingTop: 0,
  },
  competitorCard: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginRight: 12,
    width: 150,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  competitorLogo: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  competitorLogoText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#475569',
  },
  competitorName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
    textAlign: 'center',
    marginBottom: 4,
  },
  competitorPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#22c55e',
    marginBottom: 4,
  },
  competitorRating: {
    fontSize: 12,
    color: '#64748b',
  },
  chatFab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
  },
});

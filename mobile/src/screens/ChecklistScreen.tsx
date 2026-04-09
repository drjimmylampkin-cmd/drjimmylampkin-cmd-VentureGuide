import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@ventureguide_checklist';

const CHECKLIST_ITEMS = [
  { id: 'ein', title: 'Get your EIN', category: 'legal', priority: 'high', time: '30 min' },
  { id: 'bank', title: 'Open a business bank account', category: 'financial', priority: 'high', time: '1–2 hours' },
  { id: 'register', title: 'Register your business name', category: 'legal', priority: 'high', time: '1 hour' },
  { id: 'operating-agreement', title: 'Draft an operating agreement', category: 'legal', priority: 'high', time: '2 hours' },
  { id: 'boir', title: 'File FinCEN Beneficial Ownership Report', category: 'legal', priority: 'high', time: '20 min' },
  { id: 'business-license', title: 'Obtain local business license', category: 'legal', priority: 'medium', time: '1–3 days' },
  { id: 'accounting', title: 'Set up accounting software', category: 'financial', priority: 'medium', time: '2 hours' },
  { id: 'insurance', title: 'Get business insurance', category: 'financial', priority: 'medium', time: '1–2 days' },
  { id: 'email', title: 'Set up professional email', category: 'operations', priority: 'medium', time: '30 min' },
  { id: '411', title: 'Add business to 411 directory', category: 'operations', priority: 'low', time: '15 min' },
  { id: 'website', title: 'Build or claim your website', category: 'growth', priority: 'medium', time: '1–5 days' },
  { id: 'google', title: 'Claim Google Business Profile', category: 'growth', priority: 'medium', time: '30 min' },
];

const priorityColors: Record<string, string> = {
  high: '#ef4444',
  medium: '#f59e0b',
  low: '#64748b',
};

export default function ChecklistScreen() {
  const [completed, setCompleted] = useState<Set<string>>(new Set());

  React.useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      if (stored) setCompleted(new Set(JSON.parse(stored)));
    });
  }, []);

  const toggle = (id: string) => {
    setCompleted((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(next)));
      return next;
    });
  };

  const completedCount = CHECKLIST_ITEMS.filter((i) => completed.has(i.id)).length;
  const percent = Math.round((completedCount / CHECKLIST_ITEMS.length) * 100);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Post-Formation Checklist</Text>
      <Text style={styles.subheading}>
        Complete these steps to protect and grow your new business.
      </Text>

      <View style={styles.progressCard}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel}>Your Progress</Text>
          <Text style={styles.progressCount}>{completedCount} / {CHECKLIST_ITEMS.length}</Text>
        </View>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${percent}%` }]} />
        </View>
        <Text style={styles.progressPercent}>{percent}% complete</Text>
      </View>

      {CHECKLIST_ITEMS.map((item) => {
        const done = completed.has(item.id);
        return (
          <TouchableOpacity
            key={item.id}
            style={[styles.item, done && styles.itemDone]}
            onPress={() => toggle(item.id)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done }}
            accessibilityLabel={item.title}
          >
            <View style={[styles.checkbox, done && styles.checkboxDone]}>
              {done && <Ionicons name="checkmark" size={14} color="#fff" />}
            </View>
            <View style={styles.itemContent}>
              <Text style={[styles.itemTitle, done && styles.itemTitleDone]}>{item.title}</Text>
              <View style={styles.itemMeta}>
                <View style={[styles.priorityDot, { backgroundColor: priorityColors[item.priority] }]} />
                <Text style={styles.metaText}>{item.priority}</Text>
                <Text style={styles.metaSep}>·</Text>
                <Ionicons name="time-outline" size={12} color="#94a3b8" />
                <Text style={styles.metaText}>{item.time}</Text>
              </View>
            </View>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 32 },
  heading: { fontSize: 24, fontWeight: 'bold', color: '#1e293b', marginBottom: 8 },
  subheading: { fontSize: 14, color: '#64748b', marginBottom: 20, lineHeight: 20 },
  progressCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressLabel: { fontSize: 14, fontWeight: '600', color: '#1e293b' },
  progressCount: { fontSize: 14, fontWeight: '700', color: '#1e3a5f' },
  progressBar: { height: 8, backgroundColor: '#e2e8f0', borderRadius: 4, overflow: 'hidden', marginBottom: 6 },
  progressFill: { height: '100%', backgroundColor: '#1e3a5f', borderRadius: 4 },
  progressPercent: { fontSize: 12, color: '#64748b', textAlign: 'right' },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  itemDone: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0', borderWidth: 1 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#cbd5e1',
    marginRight: 12,
    marginTop: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxDone: { backgroundColor: '#10b981', borderColor: '#10b981' },
  itemContent: { flex: 1 },
  itemTitle: { fontSize: 14, fontWeight: '600', color: '#1e293b', marginBottom: 4 },
  itemTitleDone: { textDecorationLine: 'line-through', color: '#94a3b8' },
  itemMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  priorityDot: { width: 7, height: 7, borderRadius: 4 },
  metaText: { fontSize: 11, color: '#94a3b8' },
  metaSep: { fontSize: 11, color: '#cbd5e1', marginHorizontal: 2 },
});

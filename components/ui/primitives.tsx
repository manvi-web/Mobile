/**
 * Shared UI primitives matching the website's component look:
 *   <Screen>        page wrapper (page bg + content max-width on wide screens)
 *   <Card>          white rounded card with hairline border + soft shadow
 *   <StatusBadge>   instance status pill (running/idle/stopped/…)
 *   <Pill>          generic small chip (e.g. "Single Node")
 *   <SectionTitle>  section heading + optional caption
 */
import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { Numen } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';

export function Screen({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const r = useResponsive();
  return (
    <View style={[styles.screen, style]}>
      <View style={{ width: '100%', maxWidth: r.contentMaxWidth, alignSelf: 'center', flex: 1 }}>
        {children}
      </View>
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, Numen.shadow.card, style]}>{children}</View>;
}

export function StatusBadge({ status }: { status: string }) {
  const key = normalizeStatus(status);
  const palette = Numen.status[key] ?? Numen.status.idle;
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <View style={[styles.badgeDot, { backgroundColor: palette.fg }]} />
      <Text style={[styles.badgeText, { color: palette.fg }]}>{titleCase(key)}</Text>
    </View>
  );
}

export function Pill({ label }: { label: string }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.pillText}>{label}</Text>
    </View>
  );
}

export function SectionTitle({ title, caption }: { title: string; caption?: string }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {caption ? <Text style={styles.sectionCaption}>{caption}</Text> : null}
    </View>
  );
}

function normalizeStatus(s: string): string {
  const v = String(s || '').toLowerCase();
  if (v.includes('run')) return 'running';
  if (v.includes('idle')) return 'idle';
  if (v.includes('stop')) return 'stopped';
  if (v.includes('terminat')) return 'terminated';
  if (v.includes('fail')) return 'failed';
  if (v.includes('progress') || v.includes('provision') || v.includes('launch')) return 'inProgress';
  return 'idle';
}

function titleCase(s: string) {
  if (s === 'inProgress') return 'In Progress';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Numen.color.page },
  card: {
    backgroundColor: Numen.color.surface,
    borderRadius: Numen.radius.lg,
    borderWidth: 1,
    borderColor: Numen.color.border,
    padding: 16,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Numen.radius.pill,
  },
  badgeDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  pill: {
    alignSelf: 'flex-start',
    backgroundColor: '#e8e8e8',
    borderRadius: Numen.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pillText: { fontSize: 12, fontWeight: '600', color: Numen.color.text },
  section: { marginBottom: 12 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: Numen.color.heading },
  sectionCaption: { fontSize: 13, color: Numen.color.textFaint, marginTop: 3 },
});

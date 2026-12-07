import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radii, spacing } from '../design/theme';

const PRIVACY_URL = 'https://30daysleepcoach.com/privacy.html';

type Props = {
  onAccept: () => Promise<void>;
  onDecline: () => void;
};

const shared = [
  'Your check-ins, notes, and coaching messages',
  'Sleep metrics you connect from Apple Health or Oura',
  'Your sleep profile, such as your goal, schedule, and time zone',
];

export function AiConsentScreen({ onAccept, onDecline }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const accept = async () => {
    setBusy(true);
    setError('');
    try {
      await onAccept();
    } catch {
      setError('We could not save your choice. Check your connection and try again.');
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={s.container}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.eyebrow}>BEFORE YOUR FIRST SESSION</Text>
        <Text accessibilityRole="header" style={s.title}>How your coach works</Text>
        <Text style={s.copy}>
          Your sleep coach is powered by AI from outside companies. To personalize coaching, 30 Day Sleep Coach shares this information with them:
        </Text>

        <View style={s.card}>
          {shared.map(item => (
            <View key={item} style={s.row}>
              <View style={s.dot} />
              <Text style={s.rowText}>{item}</Text>
            </View>
          ))}
        </View>

        <View style={s.card}>
          <Text style={s.provider}>Anthropic</Text>
          <Text style={s.providerCopy}>Generates your coaching replies, daily plans, and briefings.</Text>
          <Text style={[s.provider, s.providerSpacing]}>Mem0</Text>
          <Text style={s.providerCopy}>Remembers relevant context between sessions so you don’t have to repeat yourself.</Text>
        </View>

        <Text style={s.copy}>
          We don’t use your health data for advertising. Deleting your account removes your coaching data, including saved coaching memory.
        </Text>

        <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(PRIVACY_URL)}>
          <Text style={s.link}>Read the privacy policy</Text>
        </Pressable>

        {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={() => void accept()}
          style={[s.primary, busy && s.disabled]}
        >
          {busy ? <ActivityIndicator color={colors.ink} /> : <Text style={s.primaryText}>Agree and continue</Text>}
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={onDecline} style={s.secondary}>
          <Text style={s.secondaryText}>Not now, sign out</Text>
        </Pressable>
        <Text style={s.footnote}>Coaching needs this to work. You can come back and agree any time.</Text>
      </ScrollView>
      <StatusBar style="light" />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: 24, paddingVertical: spacing.xxl },
  eyebrow: { color: colors.accentSoft, fontSize: 12, fontWeight: '700', letterSpacing: 1.5, marginBottom: 12 },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.6, lineHeight: 36, marginBottom: 12 },
  copy: { color: colors.textMuted, fontSize: 16, lineHeight: 24, marginBottom: spacing.md },
  card: { backgroundColor: colors.surface, borderRadius: radii.card, padding: spacing.lg, marginBottom: spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing.sm },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent, marginTop: 9, marginRight: spacing.sm },
  rowText: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 22 },
  provider: { color: colors.text, fontSize: 16, fontWeight: '700' },
  providerSpacing: { marginTop: spacing.md },
  providerCopy: { color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: 4 },
  link: { color: colors.accent, fontSize: 15, fontWeight: '600', textDecorationLine: 'underline', marginBottom: spacing.lg },
  error: { color: colors.danger, fontSize: 15, lineHeight: 22, marginBottom: spacing.md },
  primary: { backgroundColor: colors.accent, borderRadius: radii.control, alignItems: 'center', justifyContent: 'center', minHeight: 52 },
  primaryText: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.6 },
  secondary: { alignItems: 'center', justifyContent: 'center', minHeight: 48, marginTop: spacing.sm },
  secondaryText: { color: colors.textMuted, fontSize: 15, fontWeight: '600' },
  footnote: { color: colors.textFaint, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: spacing.xs },
});

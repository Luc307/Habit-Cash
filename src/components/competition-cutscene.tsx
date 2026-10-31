import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, AppState, Easing, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Community, CourseEffect } from '../domain/competitive';
import { competitionImpact, competitionOutcome, competitionPlacement } from '../domain/competition-result';
import { communityPlayerColor } from '../domain/community-chart';
import { money } from '../domain/model';
import { useFeedback } from './feedback';
import { useReducedMotion } from './motion';
import { LeagueBadge } from './league-badge';
import { Button, Icon, useTheme } from './ui';

const driver = Platform.OS !== 'web';
const revealDuration = 2100;
// Native interpolation does not apply an easing callback; share sampled easing.
const revealFrames = Array.from({ length: 31 }, (_, i) => i / 30);
const revealCurve = revealFrames.map(Easing.out(Easing.cubic));

export function CompetitionCutscene({ community, userId, effects, onFinish, children }: {
  community: Community; userId: string; effects: CourseEffect[]; onFinish: () => Promise<boolean>; children?: ReactNode;
}) {
  const { colors, styles, isDark } = useTheme();
  const reduced = useReducedMotion();
  const feedback = useFeedback();
  const cue = useRef(feedback);
  useEffect(() => { cue.current = feedback; }, [feedback]);
  const [reveal] = useState(() => new Animated.Value(0));
  const [exit] = useState(() => new Animated.Value(1));
  const [leaving, setLeaving] = useState(false);
  const player = community.players.find(player => player.id === userId);
  const winner = !!player && !player.left && player.rank === 1;
  const impact = competitionImpact(community, userId, effects);
  const accent = player ? communityPlayerColor(community, player, userId, colors.accent, isDark) : colors.accent;
  const standings = [...community.players].sort((a, b) => Number(a.left) - Number(b.left) || (a.rank ?? Infinity) - (b.rank ?? Infinity));

  useFocusEffect(useCallback(() => {
    if (reduced) { reveal.setValue(revealDuration); return; }
    reveal.setValue(0);
    const animation = Animated.timing(reveal, {
      toValue: revealDuration, duration: revealDuration, easing: Easing.linear, useNativeDriver: driver, isInteraction: false,
    });
    animation.start();
    if (winner) cue.current('success');
    const subscription = AppState.addEventListener('change', value => {
      if (value === 'active') return;
      animation.stop(); reveal.setValue(revealDuration);
    });
    return () => { animation.stop(); subscription.remove(); };
  }, [reduced, winner, reveal]));

  const entrance = (at: number, distance = 20, scale = 1) => {
    const value = reveal.interpolate({ inputRange: revealFrames.map(t => at + t * 600), outputRange: revealCurve, extrapolate: 'clamp' });
    return { opacity: value, transform: [
      { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) },
      { scale: value.interpolate({ inputRange: [0, 1], outputRange: [scale, 1] }) },
    ] };
  };
  const finish = () => {
    if (leaving) return;
    setLeaving(true);
    Animated.timing(exit, { toValue: 0, duration: reduced ? 0 : 160, easing: Easing.out(Easing.cubic), useNativeDriver: driver }).start(async ({ finished }) => {
      if (!finished) return;
      if (!await onFinish()) { exit.setValue(1); setLeaving(false); }
    });
  };

  return <Animated.View style={{ flex: 1, opacity: exit, transform: [{ translateY: exit.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={scene.content}>
        <Animated.View style={[scene.top, entrance(0)]}>
          <Text accessibilityRole="header" style={[scene.community, { color: colors.text }]}>{community.name}</Text>
          <Text style={styles.small}>{community.duration}-day round · Complete</Text>
        </Animated.View>
        <View style={scene.stage}>
          <Animated.Text accessibilityRole="header" style={[styles.heading, { textAlign: 'center' }, entrance(180)]}>{winner ? 'You won.' : player?.left ? 'Round left.' : 'Your finish.'}</Animated.Text>
          <Animated.View style={[scene.medal, entrance(340, 28, .88)]}>
            <Icon name={winner ? 'Competitive' : 'Finish'} size={64} color={accent} />
            <Text style={[scene.rank, { color: accent }]}>{player && competitionPlacement(community, player) ? `#${competitionPlacement(community, player)}` : '\u2014'}</Text>
          </Animated.View>
          <Animated.View style={[{ alignItems: 'center', gap: 16 }, entrance(520)]}>
            <Text style={[styles.text, { textAlign: 'center' }]}>{competitionOutcome(community, userId)}</Text>
            {player && <Text style={[styles.small, { fontVariant: ['tabular-nums'] }]}>{player.progress >= 0 ? '+' : ''}{player.progress.toFixed(2)}% round progress</Text>}
          </Animated.View>
        </View>
        <Animated.View style={[scene.section, { borderColor: colors.divider }, entrance(740)]}>
          <Text accessibilityRole="header" style={styles.subheading}>Stock change</Text>
          <Text style={[styles.heading, { marginTop: 0, color: impact.amount < 0 ? colors.danger : accent }]}>{impact.title}</Text>
          {impact.before !== null && impact.after !== null && <View style={scene.stock}>
            <View style={{ flex: 1, gap: 5 }}><Text style={styles.small}>Before effect</Text><Text style={styles.subheading}>{money(impact.before)}</Text></View>
            <Icon name="Chevron" color={colors.secondary} />
            <View style={{ flex: 1, gap: 5, alignItems: 'flex-end' }}><Text style={styles.small}>After effect</Text><Text style={styles.subheading}>{money(impact.after)}</Text></View>
          </View>}
          <Text style={styles.text}>{impact.detail}</Text>
        </Animated.View>
        <Animated.View style={[scene.section, { borderColor: colors.divider }, entrance(980)]}>
          <Text accessibilityRole="header" style={styles.subheading}>Final standings</Text>
          {standings.map((entry, i) => <Animated.View key={entry.id} style={[scene.standing, entrance(1060 + Math.min(i, 5) * 70, 12)]}>
            <Text style={[styles.buttonText, { color: communityPlayerColor(community, entry, userId, colors.accent, isDark), width: 36 }]}>{competitionPlacement(community, entry) ? `${competitionPlacement(community, entry)}.` : '\u2014'}</Text>
            <Text style={[styles.text, { flex: 1 }]}>{entry.name}{entry.id === userId ? ' (you)' : ''}{entry.left ? ' · Left' : ''}</Text><LeagueBadge rating={entry.rating} label={false} />
            <Text style={[styles.buttonText, { fontVariant: ['tabular-nums'] }]}>{entry.progress >= 0 ? '+' : ''}{entry.progress.toFixed(2)}%</Text>
          </Animated.View>)}
        </Animated.View>
        <Animated.View style={[scene.section, { borderColor: colors.divider }, entrance(1500)]}>{children}</Animated.View>
      </ScrollView>
      <View style={[scene.footer, { backgroundColor: colors.background }]}>
        <Button disabled={leaving} onPress={finish} style={{ backgroundColor: colors.accent, alignItems: 'center' }} textColor="#FFFFFF">Exit</Button>
      </View>
    </SafeAreaView>
  </Animated.View>;
}

const scene = StyleSheet.create({
  content: { flexGrow: 1, width: '100%', maxWidth: 624, alignSelf: 'center', padding: 24, paddingBottom: 36, gap: 28 },
  top: { alignItems: 'center', gap: 6 },
  community: { fontSize: 36, fontWeight: '800', letterSpacing: -1, textAlign: 'center' },
  stage: { alignItems: 'center', gap: 16, paddingVertical: 12 },
  medal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  rank: { fontSize: 88, fontWeight: '800', letterSpacing: -2.6, fontVariant: ['tabular-nums'] },
  section: { borderTopWidth: 1, paddingTop: 24, gap: 14 },
  stock: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 },
  standing: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  footer: { width: '100%', maxWidth: 624, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 14, paddingBottom: 28 },
});

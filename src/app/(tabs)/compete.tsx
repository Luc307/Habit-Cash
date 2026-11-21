import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Icon, Screen, useTheme } from '../../components/ui';
import { useCompetitive } from '../../data/competitive';
import { useRanked } from '../../data/ranked';
import { useStore } from '../../data/store';
import { pendingCompetitionResult } from '../../domain/competition-result';

const dateTime = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function Mode({ title, icon, detail, notice, onPress }: { title: string; icon: string; detail: string; notice?: string; onPress: () => void }) {
  const { colors, styles } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={[title, notice, detail].filter(Boolean).join('. ')} onPress={onPress}
    style={({ pressed }) => [styles.tile, { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: pressed ? colors.selected : colors.surface }]}>
    <Icon name={icon} color={colors.accent} size={25} />
    <View style={{ flex: 1, gap: 4 }}>
      <Text style={styles.subheading}>{title}</Text>
      {notice && <Text style={[styles.small, { color: colors.accent, fontWeight: '700' }]}>{notice}</Text>}
      <Text style={styles.small}>{detail}</Text>
    </View>
    <Icon name="Chevron" color={colors.secondary} size={18} />
  </Pressable>;
}

export default function Compete() {
  const account = useCompetitive();
  const ranked = useRanked();
  const { state, now } = useStore();
  const local = account.signedIn ? state?.competitive : undefined;
  const communityResult = pendingCompetitionResult(local);
  const round = local?.snapshot?.community;
  const match = ranked.snapshot?.match;
  const rankedResult = ranked.unreadResultIds[0];

  let communityDetail = 'Create a round or join with a code.';
  if (round?.status === 'lobby') communityDetail = `${round.name} · Lobby`;
  if (round?.status === 'active') communityDetail = round.endsAt
    ? `${round.name} · Ends ${dateTime.format(round.endsAt)}` : `${round.name} · Round in progress`;

  let rankedDetail = 'Find opponents in a three-player match.';
  if (ranked.snapshot?.queue) rankedDetail = 'Finding opponents…';
  if (match) {
    if (now < match.startsAt) rankedDetail = `Starts ${dateTime.format(match.startsAt)}`;
    else if (match.status === 'review') rankedDetail = `Review ends ${dateTime.format(match.reviewEndsAt)}`;
    else rankedDetail = `Match ends ${dateTime.format(match.endsAt)}`;
  }

  return <Screen title="Compete">
    <View style={{ gap: 12 }}>
      <Mode title="Community" icon="Community" detail={communityDetail} notice={communityResult ? 'Round results ready' : undefined}
        onPress={() => {
          if (communityResult) router.push({ pathname: '/competition-finished', params: { id: communityResult } });
          else router.push('/communities');
        }} />
      <Mode title="Ranked" icon="Competitive" detail={rankedDetail}
        notice={rankedResult ? 'Match results ready' : ranked.unreadMatchId ? 'Opponents found' : undefined}
        onPress={() => {
          if (rankedResult) router.push({ pathname: '/competitive', params: { result: rankedResult } });
          else if (match) router.push({ pathname: '/competitive', params: { match: match.id } });
          else router.push('/competitive');
        }} />
    </View>
  </Screen>;
}

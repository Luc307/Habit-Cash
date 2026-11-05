import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Button, Copy, Icon, useTheme } from './ui';
import { useFeedback } from './feedback';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';

export function CompetitiveDevTools() {
  const { colors, styles } = useTheme();
  const feedback = useFeedback();
  const [expanded, setExpanded] = useState(false);
  const account = useCompetitive();
  const { state, busy: saving } = useStore();
  const local = state?.competitive, snapshot = local?.snapshot, community = snapshot?.community;
  const disabled = !account.ready || !account.configured || account.busy || saving || account.offline || account.conflict;
  const testing = account.signedIn && community?.testing;
  const pending = local?.outbox.length ?? 0, rejected = local?.rejected.length ?? 0;
  return <View style={{ borderTopWidth: 1, borderColor: colors.divider }}>
    <Pressable accessibilityRole="button" accessibilityLabel="Developer tools" accessibilityState={{ expanded }} onPress={() => { feedback('tap'); setExpanded(value => !value); }} style={({ pressed }) => [styles.control, { minHeight: 44, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, opacity: pressed ? .65 : 1 }]}>
      <Text style={[styles.small, { flex: 1, fontWeight: '500' }]}>Developer tools</Text>
      <View style={{ transform: [{ rotate: expanded ? '90deg' : '0deg' }] }}><Icon name="Chevron" size={14} color={colors.secondary} /></View>
    </Pressable>
    {expanded && <View style={{ gap: 12, paddingBottom: 4 }}>
      <Copy small>Private test rounds. Your saved stock stays unchanged.</Copy>
      {!account.signedIn ? <ToolButton disabled={!account.ready} onPress={() => router.push('/account')}>Sign in to test</ToolButton> : <>
      {!community ? <ToolButton disabled={disabled} onPress={() => { void account.develop('create'); }}>Create test community</ToolButton> : !testing ? <Copy small>Testing needs a free community slot. Leaving an active real round costs 10%.</Copy> : <>
        {community.status === 'lobby' && <ToolButton disabled={disabled} onPress={() => { void account.develop('add-player'); }}>Add test opponent</ToolButton>}
        {community.status === 'active' && <>
          <Copy small>Progress adds a simulated Hard task.</Copy>
          <View>{community.players.filter(player => !player.left).map(player => {
            const name = player.id === snapshot?.user.id ? 'You' : player.name;
            return <View key={player.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 4 }}>
              <Text style={[styles.small, { color: colors.text, flex: 1 }]}>{name}</Text>
              <ToolButton label={`Add progress: ${name}`} disabled={disabled} onPress={() => { void account.develop('reward', player.id); }}>Add progress</ToolButton>
            </View>;
          })}</View>
          <ToolButton disabled={disabled} onPress={() => { void account.develop('finish'); }}>Finish round</ToolButton>
        </>}
      </>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1 }}>{!!(pending || rejected) && <Copy small>{pending} pending · {rejected} rejected</Copy>}</View>
        <Button quiet label="Refresh and sync" disabled={disabled} style={{ minHeight: 44, paddingVertical: 8 }} textColor={colors.secondary} onPress={() => { void account.refresh(); }}><Text style={{ fontSize: 13, fontWeight: '400' }}>Sync now</Text></Button>
      </View>
      </>}
    </View>}
  </View>;
}

function ToolButton({ children, label, disabled, onPress }: { children: string; label?: string; disabled: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return <Button quiet label={label} disabled={disabled} onPress={onPress} style={{ alignSelf: 'flex-start', minHeight: 44, paddingVertical: 9, paddingHorizontal: 12, backgroundColor: colors.surface, borderColor: colors.divider, borderRadius: 12 }}><Text style={{ fontSize: 13, fontWeight: '500' }}>{children}</Text></Button>;
}

import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, Text, View } from 'react-native';
import { Button, Copy, Divider, Icon, Screen, useTheme } from '../../components/ui';
import { CommunityPanel } from '../../components/community-panel';
import { useCompetitive } from '../../data/competitive';
import { useStore } from '../../data/store';
import { motionDuration, motionEasing, useReducedMotion } from '../../components/motion';

export default function Competitive() {
  const { styles } = useTheme();
  const account = useCompetitive();
  const { state, update } = useStore();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [progress] = useState(() => new Animated.Value(1));
  const [switching, setSwitching] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => () => progress.stopAnimation(), [progress]);
  const newCommunity = (id: string) => {
    if (switching) return;
    if (reduced) { setDismissed(id); return; }
    setSwitching(true);
    Animated.timing(progress, { toValue: 0, duration: 140, easing: Easing.in(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web', isInteraction: false }).start(({ finished }) => {
      if (!finished) { setSwitching(false); return; }
      setDismissed(id);
      Animated.timing(progress, { toValue: 1, duration: motionDuration, easing: motionEasing,
        useNativeDriver: Platform.OS !== 'web', isInteraction: false }).start(() => setSwitching(false));
    });
  };
  const local = state?.competitive, snapshot = local?.snapshot;
  const current = account.signedIn ? snapshot?.community : null;
  const latest = snapshot?.latestResult;
  const community = account.signedIn ? current ?? (latest?.id !== dismissed ? latest : null) : null;
  const openedResult = useRef<string | null>(null);
  const finishedId = community?.status === 'finished' ? community.id : null;
  useFocusEffect(useCallback(() => {
    if (!finishedId || openedResult.current === finishedId) return;
    openedResult.current = finishedId;
    router.push({ pathname: '/competition-finished', params: { id: finishedId } });
  }, [finishedId]));
  const open = (action: 'create' | 'join') => {
    if (!account.signedIn) { router.push('/account'); return; }
    router.push({ pathname: '/community', params: { action } });
  };
  if (!account.signedIn) return <Screen title="Competitive" showAccount={false} fill><Divider />
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24, paddingVertical: 32 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Open your account" onPress={() => router.push('/account')} style={({ pressed }) => ({ width: 144, height: 144, alignItems: 'center', justifyContent: 'center', opacity: pressed ? .65 : 1 })}>
        <Icon name="Account" size={66} />
      </Pressable>
      <Text style={[styles.text, { textAlign: 'center', maxWidth: 320 }]}>Log into your account or create one to use competitive.</Text>
    </View>
  </Screen>;
  return <Screen title="Competitive"><Divider />
    <Animated.View pointerEvents={switching ? 'none' : 'auto'} style={{ gap: 26, opacity: progress,
      transform: [{ translateX: reduced ? 0 : progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
    {community ? <>{community.status === 'finished' ? <View style={{ gap: 16 }}><Copy>{community.name} · Competition finished</Copy><Button onPress={() => router.push({ pathname: '/competition-finished', params: { id: community.id } })}>View final results</Button></View> : <CommunityPanel key={community.id} community={community} />}{!current && <Button disabled={switching} onPress={() => newCommunity(community.id)}>New community</Button>}</> : <><View style={{ flexDirection: 'row', gap: 12, alignItems: 'stretch' }}>
      <Button style={{ flex: 1, alignItems: 'center' }} disabled={!account.ready || account.busy} onPress={() => open('create')}>Create community</Button>
      <Button style={{ flex: 1, alignItems: 'center' }} disabled={!account.ready || account.busy} onPress={() => open('join')}>Join with code</Button>
    </View>
    <Copy small>Compete in 1–30 day rounds with at least two players. The greatest percentage growth wins a 30% stock bonus. Leaving an active round costs 10%. One community at a time.</Copy></>}
    </Animated.View>
    {account.error ? <View accessibilityRole="alert"><Copy>{account.error}</Copy></View> : null}
    {account.offline && community && <Copy small>Offline. Showing saved community.</Copy>}
    {!!local?.rejected.length && <View style={styles.tile}><Copy>{local.rejected.at(-1)!.message}</Copy><Button quiet onPress={() => { void update(s => { if (s.competitive) s.competitive.rejected = []; }); }}>Dismiss</Button></View>}
  </Screen>;
}

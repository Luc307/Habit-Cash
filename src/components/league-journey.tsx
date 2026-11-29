import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Modal, PanResponder, Platform, Pressable, ScrollView, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { LEAGUES, leagueDivisions, rankFor } from '../domain/ranked';
import { shouldDismissSheet } from '../domain/gestures';
import { useReducedMotion } from './motion';
import { useFeedback } from './feedback';
import { LeagueEmblem } from './league-badge';
import { useCompetitionEmblemSize } from './competition-tab';
import { Button, Icon, useTheme } from './ui';

export function LeagueOverview({ rating, onPress, onShortcut }: { rating: number; onPress: () => void; onShortcut: () => void }) {
  const { colors, styles } = useTheme(), feedback = useFeedback();
  const { height } = useWindowDimensions();
  const size = Math.min(useCompetitionEmblemSize(), 184, Math.max(96, height - 558));
  const rank = rankFor(rating);
  const circumference = 2 * Math.PI * 88;
  return <View style={{ alignItems: 'center', gap: 10 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`View leagues. ${rank.name}. ${rank.next ? `${Math.floor(rank.progress * 100)} percent to ${rank.next.name}` : 'Highest league'}`} onLongPress={onShortcut} onPress={() => { feedback('tap'); onPress(); }} style={({ pressed }) => ({ width: size + 56, height: size, alignItems: 'center', justifyContent: 'center', opacity: pressed ? .72 : 1 })}>
      <Svg pointerEvents="none" width={size} height={size} viewBox="0 0 200 200" style={{ position: 'absolute' }}>
        <Circle cx="100" cy="100" r="88" fill="none" stroke={colors.divider} strokeWidth="8" />
        {rank.progress > 0 && <Circle cx="100" cy="100" r="88" fill="none" stroke={colors.accent} strokeWidth="8" strokeLinecap="round" strokeDasharray={[circumference * rank.progress, circumference]} transform="rotate(-90 100 100)" />}
      </Svg>
      <LeagueEmblem rating={rating} size={size * .68} />
      <View pointerEvents="none" style={{ position: 'absolute', right: 0 }}><Icon name="Chevron" color={colors.secondary} size={22} /></View>
    </Pressable>
    <Text accessibilityRole="header" style={[styles.title, { fontSize: 40, letterSpacing: -1.1, textAlign: 'center' }]}>{rank.name}</Text>
  </View>;
}

export function LeagueJourney({ rating, onClose, children }: { rating: number; onClose: () => void; children?: ReactNode }) {
  const { colors, styles } = useTheme(), { height } = useWindowDimensions();
  const reduced = useReducedMotion(), nativeDriver = Platform.OS !== 'web';
  const [drag] = useState(() => new Animated.Value(height));
  const [header, setHeader] = useState<View | null>(null);
  const origin = useRef(0), closing = useRef(false), onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(drag, { toValue: height, duration: reduced ? 0 : 220, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver }).start(({ finished }) => { if (finished) onCloseRef.current(); closing.current = false; });
  }, [drag, height, nativeDriver, reduced]);
  const begin = useCallback(() => drag.stopAnimation(value => { origin.current = value; }), [drag]);
  const settle = useCallback(() => {
    if (reduced) { drag.setValue(0); return; }
    Animated.spring(drag, { toValue: 0, damping: 30, stiffness: 360, mass: .8, overshootClamping: true, useNativeDriver: nativeDriver }).start();
  }, [drag, nativeDriver, reduced]);
  const release = useCallback((distance: number, velocity: number) => {
    if (shouldDismissSheet(Math.max(0, origin.current + distance), velocity, height * .88)) close(); else settle();
  }, [close, height, settle]);
  // Gesture callbacks read refs only when the gesture fires.
  // eslint-disable-next-line react-hooks/refs
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => !closing.current && gesture.numberActiveTouches === 1 && gesture.dy > 6 && gesture.dy > Math.abs(gesture.dx) * 1.2,
    onPanResponderGrant: begin,
    onPanResponderMove: (_, gesture) => drag.setValue(Math.max(0, origin.current + gesture.dy)),
    onPanResponderRelease: (_, gesture) => release(gesture.dy, gesture.vy),
    onPanResponderTerminate: settle,
    onPanResponderTerminationRequest: () => false,
  }), [begin, drag, release, settle]);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = header as unknown as HTMLElement;
    if (!node?.addEventListener) return;
    let start: { y: number; lastY: number; at: number; velocity: number } | null = null;
    const down = (event: PointerEvent) => {
      if (closing.current || event.button !== 0 || !event.isPrimary || (event.target as HTMLElement).closest('[role="button"]')) return;
      event.preventDefault(); begin(); start = { y: event.clientY, lastY: event.clientY, at: event.timeStamp, velocity: 0 }; node.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (!start) return;
      start.velocity = (event.clientY - start.lastY) / Math.max(1, event.timeStamp - start.at);
      start.lastY = event.clientY; start.at = event.timeStamp;
      drag.setValue(Math.max(0, origin.current + event.clientY - start.y));
    };
    const up = (event: PointerEvent) => {
      if (!start) return;
      const distance = event.clientY - start.y, velocity = event.timeStamp - start.at < 80 ? start.velocity : 0;
      start = null;
      if (event.type === 'pointercancel') settle(); else release(distance, velocity);
    };
    node.addEventListener('pointerdown', down); node.addEventListener('pointermove', move); node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
    return () => { node.removeEventListener('pointerdown', down); node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', up); };
  }, [begin, drag, header, release, settle]);
  const current = rankFor(rating);
  return <Modal visible transparent animationType="none" onRequestClose={close} onShow={() => { Animated.timing(drag, { toValue: 0, duration: reduced ? 0 : 260, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver }).start(); }}>
    <View style={{ flex: 1 }}>
      <Animated.View style={{ position: 'absolute', inset: 0, backgroundColor: '#000', opacity: drag.interpolate({ inputRange: [0, height], outputRange: [.55, 0], extrapolate: 'clamp' }) }}><Pressable accessibilityRole="button" accessibilityLabel="Dismiss leagues" onPress={close} style={{ flex: 1 }} /></Animated.View>
      <Animated.View accessibilityViewIsModal style={{ position: 'absolute', bottom: 0, width: '100%', height: '88%', maxWidth: 624, alignSelf: 'center', backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden', transform: [{ translateY: drag }] }}>
        <SafeAreaView edges={['bottom', 'left', 'right']} style={{ flex: 1 }}>
          <View ref={setHeader} {...(Platform.OS === 'web' ? {} : pan.panHandlers)} style={Platform.OS === 'web' ? { touchAction: 'none' } as ViewStyle : undefined}>
            <View style={{ height: 28, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 44, height: 4, borderRadius: 2, backgroundColor: colors.secondary }} /></View>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 20 }}><Text accessibilityRole="header" style={[styles.heading, { flex: 1, marginTop: 0 }]}>Leagues</Text><Button quiet label="Close leagues" onPress={close}>Back</Button></View>
          </View>
          <ScrollView bounces={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 20 }}>
            <View style={{ borderBottomWidth: 1, borderBottomColor: colors.divider, paddingBottom: 16, gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Text style={[styles.heading, { flex: 1, marginTop: 0 }]}>{current.name}</Text><LeagueEmblem rating={rating} size={68} /></View>
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}><Text style={[styles.subheading, { fontVariant: ['tabular-nums'] }]}>{rating} Elo</Text><Text style={styles.small}>{current.next ? `${current.next.minimum - rating} to ${current.next.name}` : 'Highest league'}</Text></View>
            </View>
            {LEAGUES.map((tier, index) => {
              const divisions = leagueDivisions(index), next = LEAGUES[index + 1];
              return <View key={tier.name} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 14 }}><LeagueEmblem rating={tier.minimum} size={64} /><View style={{ flex: 1, gap: 5 }}><Text accessibilityRole="header" style={styles.subheading}>{tier.name}</Text><Text style={[styles.small, { fontVariant: ['tabular-nums'] }]}>{tier.minimum}{next ? `–${next.minimum - 1}` : '+'} Elo</Text></View>{next && rating >= next.minimum && <Icon name="Check" color={colors.accent} />}</View>
                {divisions.map(division => { const reached = rating >= division.minimum, active = current.minimum === division.minimum; return <View key={division.name} accessible accessibilityLabel={`${division.name}, ${division.minimum} Elo, ${active ? 'current rank' : reached ? 'reached' : 'locked'}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.divider }}><View style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}><Icon name={reached ? 'Check' : 'Lock'} size={16} color={reached ? colors.accent : colors.secondary} /></View><Text style={[styles.buttonText, { flex: 1, color: active ? colors.accent : reached ? colors.text : colors.secondary }]}>{division.name}</Text><Text style={[styles.small, { fontVariant: ['tabular-nums'], fontWeight: '600', color: reached ? colors.accent : colors.secondary }]}>{division.minimum}</Text></View>; })}
              </View>;
            })}
            {children}
          </ScrollView>
        </SafeAreaView>
      </Animated.View>
    </View>
  </Modal>;
}

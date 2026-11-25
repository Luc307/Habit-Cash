import { router, usePathname } from 'expo-router';
import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, AppState, Easing, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useStore } from '../data/store';
import { introPreviewForKey, needsDailyIntro } from '../domain/daily-intro';
import { returningAfterMissedHabitDay } from '../domain/home-items';
import { boundaryFor, dateAt } from '../domain/model';
import { nightInk } from './app-palette';
import { OpeningEntrance, PageEntranceEnabled, useReducedMotion } from './motion';
import { HomeWaveLayout, OpeningVisible } from './opening-context';
import { homeWaveHeight, WaveSeam } from './wave-seam';

export { OpeningVisible } from './opening-context';
export const MissedHabitReturnDay = createContext<string | null>(null);

export function SessionIntro({ children, ready, preview = false, enabled = true }: {
  children: ReactNode; ready: boolean; preview?: boolean; enabled?: boolean;
}) {
  const [opening, setOpening] = useState<'pending' | 'return' | 'preview' | null>('pending');
  const [returnDay, setReturnDay] = useState<string | null>(null);
  const [homeWaveTop, setHomeWaveTop] = useState<number | null>(null);
  const [openingEntrance, setOpeningEntrance] = useState(0);
  const pathname = usePathname();
  const { state, update } = useStore();
  const [foreground, setForeground] = useState(() => AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const active = useRef(foreground);
  const pending = useRef(true);
  const backgroundAt = useRef<number | undefined>(undefined);
  const reduced = useReducedMotion();
  const visible = enabled && opening !== null;
  const playing = visible && opening !== 'pending';
  const finish = useCallback(() => {
    setOpeningEntrance(value => value + 1);
    setOpening(null);
  }, []);

  useEffect(() => {
    if (!ready || !pending.current || !foreground) return;
    const check = requestAnimationFrame(() => {
      if (!active.current || !pending.current) return;
      pending.current = false;
      if (preview) { setOpening('preview'); return; }
      if (!state?.tourCompleted) { setOpening(null); return; }

      const now = Date.now();
      const today = dateAt(now, state.zone, boundaryFor(state));
      const closedAt = backgroundAt.current ?? state.introClosedAt;
      backgroundAt.current = undefined;
      setReturnDay(returningAfterMissedHabitDay(state, now));
      if (state.introDay !== today || closedAt !== undefined || state.introPending) {
        void update(saved => {
          saved.introDay = today;
          delete saved.introPending;
          if (closedAt !== undefined && (saved.introClosedAt ?? Infinity) <= closedAt) delete saved.introClosedAt;
        });
      }
      setOpening(enabled && needsDailyIntro(state, now, closedAt) ? 'return' : null);
    });
    return () => cancelAnimationFrame(check);
  }, [enabled, foreground, preview, ready, state, update]);

  // Register the foreground check even when a public web route bypasses the scene.
  useEffect(() => {
    if (preview) return;
    const subscription = AppState.addEventListener('change', value => {
      const next = value === 'active';
      if (next === active.current) return;
      active.current = next;
      if (next) pending.current = true;
      else {
        const closedAt = Date.now();
        backgroundAt.current = closedAt;
        void update(saved => { if (saved.tourCompleted) saved.introClosedAt = closedAt; });
        setOpening(null);
      }
      setForeground(next);
    });
    return () => subscription.remove();
  }, [preview, update]);

  useEffect(() => {
    if (!foreground || opening !== 'return' || pathname === '/') return;
    router.replace('/');
  }, [foreground, opening, pathname]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !enabled || preview || !ready || !state?.tourCompleted) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const editing = target instanceof HTMLElement && (target.isContentEditable || !!target.closest('input, textarea, select, [role="textbox"], [role="combobox"]'));
      if (event.defaultPrevented || visible || !active.current || !introPreviewForKey(event, editing)) return;
      event.preventDefault();
      setOpening('preview');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, preview, ready, state?.tourCompleted, visible]);

  return <View style={styles.frame}>
    <View testID="opening-content" style={styles.frame} aria-hidden={visible} accessibilityElementsHidden={visible}
      importantForAccessibility={visible ? 'no-hide-descendants' : 'auto'} pointerEvents={visible ? 'none' : 'auto'}>
      <PageEntranceEnabled.Provider value={!visible}>
        <OpeningEntrance.Provider value={openingEntrance}>
          <OpeningVisible.Provider value={playing}>
            <HomeWaveLayout.Provider value={setHomeWaveTop}>
              <MissedHabitReturnDay.Provider value={returnDay}>{children}</MissedHabitReturnDay.Provider>
            </HomeWaveLayout.Provider>
          </OpeningVisible.Provider>
        </OpeningEntrance.Provider>
      </PageEntranceEnabled.Provider>
    </View>
    {playing && <OpeningScene reduced={reduced} ready={opening === 'preview' || pathname === '/'} homeWaveTop={homeWaveTop} finish={finish} />}
  </View>;
}

const openingBlue = '#5879A3';

function OpeningScene({ reduced, ready, homeWaveTop, finish }: {
  reduced: boolean; ready: boolean; homeWaveTop: number | null; finish: () => void;
}) {
  const { height, width } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!ready) return;
    const animation = Animated.sequence([
      Animated.delay(reduced ? 420 : 650),
      Animated.timing(progress, {
        toValue: 1, duration: reduced ? 210 : 740, easing: Easing.bezier(.32, 0, .18, 1),
        isInteraction: false, useNativeDriver: Platform.OS !== 'web',
      }),
    ]);
    animation.start(({ finished }) => { if (finished) finish(); });
    return () => animation.stop();
  }, [finish, progress, ready, reduced]);

  const top = height * .2 - homeWaveHeight / 2;
  const bottom = height * .8 - homeWaveHeight / 2;
  const landing = homeWaveTop ?? Math.min(height * .48, 320);
  const opacity = progress.interpolate({ inputRange: reduced ? [0, 1] : [.72, 1], outputRange: [1, 0], extrapolate: 'clamp' });
  const titleOpacity = reduced ? opacity : progress.interpolate({ inputRange: [.15, .52], outputRange: [1, 0], extrapolate: 'clamp' });

  return <Pressable testID="opening-cover" accessibilityRole="button" accessibilityLabel="Safe Yourself! Skip opening"
    onPress={ready ? finish : undefined} style={styles.cover}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: openingBlue, opacity }]} />
    <Animated.View pointerEvents="none" style={[styles.wave, {
      top: 0, opacity, transform: [{ translateY: reduced ? 0 : progress.interpolate({ inputRange: [0, 1], outputRange: [0, -top - homeWaveHeight] }) }],
    }]}>
      <View style={{ height: top, backgroundColor: nightInk }} />
      <WaveSeam />
    </Animated.View>
    <Animated.View pointerEvents="none" style={[styles.wave, {
      top: bottom, opacity, transform: [{ translateY: reduced ? 0 : progress.interpolate({ inputRange: [0, 1], outputRange: [0, Math.min(0, landing - bottom)] }) }],
    }]}>
      <WaveSeam inverted />
      <View style={{ height: height - bottom, backgroundColor: nightInk }} />
    </Animated.View>
    <Animated.Text accessibilityRole="header" style={{
      color: '#FFFFFF', fontWeight: '900', fontSize: Math.min(76, width * .107), textAlign: 'center',
      opacity: titleOpacity, transform: [{ translateY: reduced ? 0 : progress.interpolate({ inputRange: [0, 1], outputRange: [0, -height * .3] }) }],
    }}>Safe Yourself!</Animated.Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  frame: { flex: 1, minHeight: 0 },
  cover: { ...StyleSheet.absoluteFill, zIndex: 30, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  wave: { position: 'absolute', left: 0, right: 0 },
});

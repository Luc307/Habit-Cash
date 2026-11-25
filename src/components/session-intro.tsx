import { router, usePathname } from 'expo-router';
import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, AppState, Easing, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useStore } from '../data/store';
import { introPreviewForKey, needsDailyIntro } from '../domain/daily-intro';
import { returningAfterMissedHabitDay } from '../domain/home-items';
import { boundaryFor, dateAt } from '../domain/model';
import { OpeningEntrance, PageEntranceEnabled, useReducedMotion } from './motion';
import { OpeningVisible } from './opening-context';
import { WaveCanvas } from './wave-seam';
import { useTheme } from './theme';

export { OpeningVisible } from './opening-context';
export const MissedHabitReturnDay = createContext<string | null>(null);

export function SessionIntro({ children, ready, preview = false, enabled = true }: {
  children: ReactNode; ready: boolean; preview?: boolean; enabled?: boolean;
}) {
  const [opening, setOpening] = useState<'pending' | 'return' | 'preview' | null>('pending');
  const [returnDay, setReturnDay] = useState<string | null>(null);
  const [progress] = useState(() => new Animated.Value(0));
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
  useEffect(() => {
    if (!playing) progress.setValue(0);
  }, [playing, progress]);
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

  return <WaveCanvas opening={playing ? progress : undefined}>
    <View testID="opening-content" style={styles.frame} aria-hidden={visible} accessibilityElementsHidden={visible}
      importantForAccessibility={visible ? 'no-hide-descendants' : 'auto'} pointerEvents={visible ? 'none' : 'auto'}>
      <PageEntranceEnabled.Provider value={!visible}>
        <OpeningEntrance.Provider value={openingEntrance}>
          <OpeningVisible.Provider value={playing}>
            <MissedHabitReturnDay.Provider value={returnDay}>{children}</MissedHabitReturnDay.Provider>
          </OpeningVisible.Provider>
        </OpeningEntrance.Provider>
      </PageEntranceEnabled.Provider>
    </View>
    {playing && <OpeningScene reduced={reduced} ready={opening === 'preview' || pathname === '/'} progress={progress} finish={finish} />}
  </WaveCanvas>;
}

function OpeningScene({ reduced, ready, progress, finish }: {
  reduced: boolean; ready: boolean; progress: Animated.Value; finish: () => void;
}) {
  const { height, width } = useWindowDimensions();
  const { isDark } = useTheme();
  const [skipping, setSkipping] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const animation = Animated.sequence([
      Animated.delay(skipping ? 0 : reduced ? 420 : 620),
      Animated.timing(progress, {
        toValue: 1, duration: reduced ? 210 : skipping ? 300 : 890, easing: Easing.bezier(.28, .02, .22, 1),
        isInteraction: false, useNativeDriver: Platform.OS !== 'web',
      }),
    ]);
    animation.start(({ finished }) => { if (finished) finish(); });
    return () => animation.stop();
  }, [finish, progress, ready, reduced, skipping]);

  const titleOpacity = progress.interpolate({ inputRange: [.08, .56], outputRange: [1, 0], extrapolate: 'clamp' });
  return <Pressable testID="opening-cover" accessibilityRole="button" accessibilityLabel="Safe Yourself! Skip opening"
    onPress={ready ? () => setSkipping(true) : undefined} style={styles.cover}>
    <Animated.Text testID={isDark ? 'opening-title-dark' : 'opening-title-light'} accessibilityRole="header" style={{
      color: '#FFFFFF', textShadowColor: '#141E3D', textShadowRadius: isDark ? 1 : 3,
      textShadowOffset: { width: 0, height: isDark ? 0 : 1 },
      fontWeight: '900', fontSize: Math.min(76, width * .107), textAlign: 'center',
      opacity: titleOpacity,
      transform: [{ translateY: reduced ? 0 : progress.interpolate({ inputRange: [0, 1], outputRange: [0, -height * .22] }) }],
    }}>Safe Yourself!</Animated.Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  frame: { flex: 1, minHeight: 0 },
  cover: { ...StyleSheet.absoluteFill, zIndex: 30, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
});

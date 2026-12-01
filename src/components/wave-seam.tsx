import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing as WaveEasing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { nightInk } from './app-palette';
import { decorativeSvgProps } from './decorative-svg-props';
import { motionDuration, motionEasing, useAppForeground, useReducedMotion } from './motion';
import { useTheme } from './theme';
import { SwipeWave, type TabWave } from './swipe-wave';

export const waveHeight = 36;
export const headerTopPadding = 14;
export const headerRowHeight = 44;
export const wordmarkStyle = { color: '#FFF9F1', fontSize: 17, fontWeight: '800' } as const;
export function screenGutter(width: number) { return width < 360 ? 18 : 26; }

type HeaderLayout = { bottom: number; scrollOffset: { current: number }; back: boolean; tabIndex: number | null };
type WaveControls = {
  place: (layout: HeaderLayout) => void;
  measureTab: (index: number, layout: HeaderLayout) => void;
  beginTabSwipe: (from: number, to: number) => void;
  finishTabSwipe: (committed: boolean) => void;
  cancelTabSwipe: () => void;
  scrollY: Animated.Value;
  tabPosition: SharedValue<number>;
};
export const WaveLayout = createContext<WaveControls | null>(null);
export const WaveTab = createContext<number | null>(null);

// Matching periods let the entire background keep one phase across route and intro changes.
const path = 'M0 0H800V23C757 23 743 7 700 7S643 23 600 23S543 41 500 41S443 23 400 23C357 23 343 7 300 7S243 23 200 23S143 41 100 41S43 23 0 23Z';
const useNativeDriver = Platform.OS !== 'web';

export function WaveCanvas({ children, opening, hideWordmark = false }: { children: ReactNode; opening?: Animated.Value; hideWordmark?: boolean }) {
  const { colors, styles } = useTheme();
  const { width, height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [wordmarkRowWidth, setWordmarkRowWidth] = useState(0);
  const [wordmarkWidth, setWordmarkWidth] = useState(0);
  const [wordmarkReady, setWordmarkReady] = useState(false);
  const [tabWordmark, setTabWordmark] = useState(false);
  const phase = useSharedValue(0);
  const tabPosition = useSharedValue(0);
  const tabWave = useSharedValue<TabWave | null>(null);
  const rebound = useSharedValue(0);
  const tabHeaders = useRef(new Map<number, HeaderLayout>());
  const tabSwipe = useRef<{ from: number; to: number; start: number; end: number } | null>(null);
  const [level] = useState(() => new Animated.Value(116));
  const [scrollY] = useState(() => new Animated.Value(0));
  const [wordmarkSide] = useState(() => new Animated.Value(0));
  const activeHeader = useRef<HeaderLayout>(null);
  const requestedHeader = useRef<HeaderLayout>(null);
  const reduced = useReducedMotion();
  const foreground = useAppForeground();
  const viewport = size.height || height;
  useEffect(() => {
    if (reduced || !foreground) { phase.set(0); return; }
    phase.set(withRepeat(
      withTiming(1, { duration: 5200, easing: WaveEasing.linear, reduceMotion: ReduceMotion.Never }),
      -1, false, undefined, ReduceMotion.Never,
    ));
    return () => cancelAnimation(phase);
  }, [foreground, phase, reduced]);

  const measureTab = useCallback((index: number, layout: HeaderLayout) => {
    tabHeaders.current.set(index, layout);
  }, []);

  const cancelTabSwipe = useCallback(() => {
    tabSwipe.current = null;
    tabWave.set(null);
    rebound.set(0);
  }, [rebound, tabWave]);

  useEffect(() => { if (opening) cancelTabSwipe(); }, [cancelTabSwipe, opening]);

  const beginTabSwipe = useCallback((from: number, to: number) => {
    cancelTabSwipe();
    const source = tabHeaders.current.get(from);
    const destination = tabHeaders.current.get(to);
    if (!source || !destination) return;
    const start = Math.max(-waveHeight, source.bottom - source.scrollOffset.current);
    const end = Math.max(-waveHeight, destination.bottom - destination.scrollOffset.current);
    tabSwipe.current = { from, to, start, end };
    tabWave.set({
      leftIndex: Math.min(from, to), leftLevel: from < to ? start : end, rightLevel: from < to ? end : start,
    });
  }, [cancelTabSwipe, tabWave]);

  const finishTabSwipe = useCallback((committed: boolean) => {
    const swipe = tabSwipe.current;
    tabSwipe.current = null;
    if (!swipe || !committed || reduced || Math.max(swipe.from, swipe.to) !== 1) {
      cancelTabSwipe();
      return;
    }
    const change = swipe.end - swipe.start;
    const overshoot = Math.sign(change || swipe.from - swipe.to) * Math.min(22, 12 + Math.abs(change) * .045);
    rebound.set(withSequence(
      withTiming(overshoot, { duration: 62, easing: WaveEasing.out(WaveEasing.quad) }),
      withSpring(0, { stiffness: 560, damping: 22, mass: .64, energyThreshold: .009 }, finished => {
        if (finished) tabWave.set(null);
      }),
    ));
  }, [cancelTabSwipe, rebound, reduced, tabWave]);

  const place = useCallback((layout: HeaderLayout) => {
    const previous = activeHeader.current;
    const previousSide = requestedHeader.current?.back;
    requestedHeader.current = layout;
    setTabWordmark(layout.tabIndex !== null);
    const swipe = tabSwipe.current;
    if (swipe && (layout.tabIndex === swipe.from || layout.tabIndex === swipe.to) && previous?.back === layout.back) {
      level.setValue(layout.bottom);
      scrollY.setValue(layout.scrollOffset.current);
      activeHeader.current = layout;
      return;
    }
    if (reduced || !previous) {
      level.setValue(layout.bottom);
      scrollY.setValue(layout.scrollOffset.current);
      wordmarkSide.setValue(Number(layout.back));
      activeHeader.current = layout;
      setWordmarkReady(true);
      return;
    }
    if (previousSide !== layout.back) {
      Animated.timing(wordmarkSide, {
        toValue: Number(layout.back), duration: motionDuration, easing: motionEasing, isInteraction: false, useNativeDriver,
      }).start();
    }
    if (previous.scrollOffset === layout.scrollOffset) {
      if (previous.bottom === layout.bottom) return;
      level.setValue(layout.bottom);
      activeHeader.current = layout;
      return;
    }
    level.stopAnimation(currentLevel => {
      if (requestedHeader.current !== layout) return;
      const offset = layout.scrollOffset.current;
      // Keep the edge in place while handing the canvas to a differently scrolled route.
      level.setValue(Math.max(-waveHeight, currentLevel - previous.scrollOffset.current) + offset);
      scrollY.setValue(offset);
      activeHeader.current = layout;
      Animated.timing(level, {
        toValue: layout.bottom, duration: 510, easing: Easing.bezier(.22, .76, .24, 1), isInteraction: false, useNativeDriver,
      }).start();
    });
  }, [level, reduced, scrollY, wordmarkSide]);
  const layout = useMemo(() => ({
    place, measureTab, beginTabSwipe, finishTabSwipe, cancelTabSwipe, scrollY, tabPosition,
  }), [place, measureTab, beginTabSwipe, finishTabSwipe, cancelTabSwipe, scrollY, tabPosition]);

  const offset = useMemo(() => scrollY.interpolate({
    inputRange: [0, 1], outputRange: [0, 1], extrapolateLeft: 'clamp',
  }), [scrollY]);

  const position = useMemo(() => {
    const seam = Animated.subtract(level, offset).interpolate({
      inputRange: [-waveHeight, 0], outputRange: [-waveHeight, 0], extrapolateLeft: 'clamp',
    });
    if (!opening || reduced) return seam;
    const lift = opening.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
    return Animated.add(seam, Animated.multiply(Animated.subtract(viewport * .2 - waveHeight / 2, seam), lift));
  }, [level, offset, opening, reduced, viewport]);

  const shift = useAnimatedStyle(() => ({ transform: [{ translateX: (phase.value - 1) * size.width }] }));
  const idleWave = useAnimatedStyle(() => ({ opacity: tabWave.value ? 0 : 1 }));
  const edge = (inverted = false) => <View style={{ height: waveHeight, overflow: 'hidden', transform: inverted ? [{ scaleY: -1 }] : undefined }}>
    <Reanimated.View style={[{ width: '200%' }, shift]}>
      <Svg width="100%" height={waveHeight} viewBox="0 0 800 44" preserveAspectRatio="none" {...decorativeSvgProps}>
        <Path d={path} fill={nightInk} />
      </Svg>
    </Reanimated.View>
  </View>;

  const gutter = screenGutter(width);
  const wordmarkLeft = gutter + 35; // Tick's 28-point perch and 7-point gap.
  const wordmarkTravel = Math.max(0, wordmarkRowWidth - wordmarkLeft - gutter - wordmarkWidth);
  const showWordmark = wordmarkReady && !tabWordmark && !hideWordmark;

  return <WaveLayout.Provider value={layout}>
    <View style={{ flex: 1, minHeight: 0, backgroundColor: colors.background }}
      onLayout={({ nativeEvent: { layout } }) => setSize(previous => previous.width === layout.width && previous.height === layout.height
        ? previous : { width: layout.width, height: layout.height })}>
      <View pointerEvents="none" {...decorativeSvgProps} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
        <Reanimated.View style={[StyleSheet.absoluteFill, idleWave]}>
          <Animated.View testID="shared-wave" style={[StyleSheet.absoluteFill, { transform: [{ translateY: position }] }]}>
            <View style={{ position: 'absolute', bottom: '100%', height: '100%', left: 0, right: 0, backgroundColor: nightInk, transform: [{ translateY: 1 }] }} />
            {edge()}
          </Animated.View>
        </Reanimated.View>
        <SwipeWave width={size.width || width} height={waveHeight} shape={tabWave} position={tabPosition} phase={phase} rebound={rebound} />
        {opening && <Animated.View testID="opening-lower-wave" style={[StyleSheet.absoluteFill, {
          opacity: opening.interpolate({ inputRange: [.32, .86], outputRange: [1, 0], extrapolate: 'clamp' }),
          transform: [{ translateY: opening.interpolate({
            inputRange: [0, 1], outputRange: [viewport * .8 - waveHeight / 2, viewport * (reduced ? .8 : .56) - waveHeight / 2],
          }) }],
        }]}>
          {edge(true)}
          <View style={{ position: 'absolute', top: waveHeight - 1, left: 0, right: 0, bottom: 0, backgroundColor: nightInk }} />
        </Animated.View>}
      </View>
      <SafeAreaView pointerEvents="none" edges={['left', 'right']} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
        <View style={[styles.content, { paddingHorizontal: 0 }]}
          onLayout={({ nativeEvent }) => setWordmarkRowWidth(nativeEvent.layout.width)}>
          <Animated.View aria-hidden={!showWordmark} accessibilityElementsHidden={!showWordmark}
            importantForAccessibility={showWordmark ? 'auto' : 'no-hide-descendants'} style={{ position: 'absolute', left: wordmarkLeft, top: top + headerTopPadding,
            height: headerRowHeight, justifyContent: 'center', opacity: Number(showWordmark),
            transform: [{ translateX: wordmarkSide.interpolate({ inputRange: [0, 1], outputRange: [0, wordmarkTravel] }) },
              { translateY: Animated.multiply(offset, -1) }],
          }}>
            <Text testID={tabWordmark ? undefined : "app-wordmark"} numberOfLines={1} style={[wordmarkStyle, { maxWidth: Math.max(1, wordmarkRowWidth - wordmarkLeft - gutter - 53) }]}
              onLayout={({ nativeEvent }) => setWordmarkWidth(nativeEvent.layout.width)}>Habit Cash</Text>
          </Animated.View>
        </View>
      </SafeAreaView>
      {children}
    </View>
  </WaveLayout.Provider>;
}

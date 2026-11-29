import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { nightInk } from './app-palette';
import { decorativeSvgProps } from './decorative-svg-props';
import { motionDuration, motionEasing, useAppForeground, useReducedMotion } from './motion';
import { useTheme } from './theme';

export const waveHeight = 36;
export const headerTopPadding = 14;
export const headerRowHeight = 44;
export const wordmarkStyle = { color: '#FFF9F1', fontSize: 17, fontWeight: '800' } as const;
export function screenGutter(width: number) { return width < 360 ? 18 : 26; }

type HeaderLayout = { bottom: number; scrollOffset: { current: number }; back: boolean };
export const WaveLayout = createContext<{ place: (layout: HeaderLayout) => void; scrollY: Animated.Value } | null>(null);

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
  const [phase] = useState(() => new Animated.Value(0));
  const [level] = useState(() => new Animated.Value(116));
  const [scrollY] = useState(() => new Animated.Value(0));
  const [wordmarkSide] = useState(() => new Animated.Value(0));
  const activeHeader = useRef<HeaderLayout>(null);
  const requestedHeader = useRef<HeaderLayout>(null);
  const reduced = useReducedMotion();
  const foreground = useAppForeground();
  const viewport = size.height || height;
  useEffect(() => {
    if (reduced) { phase.setValue(0); return; }
    if (!foreground) return;
    const wave = Animated.loop(Animated.timing(phase, {
      toValue: 1, duration: 5200, easing: Easing.linear, isInteraction: false, useNativeDriver,
    }));
    wave.start();
    return () => wave.stop();
  }, [foreground, phase, reduced]);

  const place = useCallback((layout: HeaderLayout) => {
    const previous = activeHeader.current;
    const previousSide = requestedHeader.current?.back;
    requestedHeader.current = layout;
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
  const layout = useMemo(() => ({ place, scrollY }), [place, scrollY]);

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

  const shift = phase.interpolate({ inputRange: [0, 1], outputRange: [-size.width, 0] });
  const edge = (inverted = false) => <View style={{ height: waveHeight, overflow: 'hidden', transform: inverted ? [{ scaleY: -1 }] : undefined }}>
    <Animated.View style={{ width: '200%', transform: [{ translateX: shift }] }}>
      <Svg width="100%" height={waveHeight} viewBox="0 0 800 44" preserveAspectRatio="none" {...decorativeSvgProps}>
        <Path d={path} fill={nightInk} />
      </Svg>
    </Animated.View>
  </View>;

  const gutter = screenGutter(width);
  const wordmarkLeft = gutter + 35; // Tick's 28-point perch and 7-point gap.
  const wordmarkTravel = Math.max(0, wordmarkRowWidth - wordmarkLeft - gutter - wordmarkWidth);

  return <WaveLayout.Provider value={layout}>
    <View style={{ flex: 1, minHeight: 0, backgroundColor: colors.background }}
      onLayout={({ nativeEvent: { layout } }) => setSize(previous => previous.width === layout.width && previous.height === layout.height
        ? previous : { width: layout.width, height: layout.height })}>
      <View pointerEvents="none" {...decorativeSvgProps} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
        <Animated.View testID="shared-wave" style={[StyleSheet.absoluteFill, { transform: [{ translateY: position }] }]}>
          <View style={{ position: 'absolute', bottom: '100%', height: '100%', left: 0, right: 0, backgroundColor: nightInk, transform: [{ translateY: 1 }] }} />
          {edge()}
        </Animated.View>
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
          <Animated.View style={{ position: 'absolute', left: wordmarkLeft, top: top + headerTopPadding,
            height: headerRowHeight, justifyContent: 'center', opacity: wordmarkReady && !hideWordmark ? 1 : 0,
            transform: [{ translateX: wordmarkSide.interpolate({ inputRange: [0, 1], outputRange: [0, wordmarkTravel] }) },
              { translateY: Animated.multiply(offset, -1) }],
          }}>
            <Text testID="app-wordmark" numberOfLines={1} style={[wordmarkStyle, { maxWidth: Math.max(1, wordmarkRowWidth - wordmarkLeft - gutter - 53) }]}
              onLayout={({ nativeEvent }) => setWordmarkWidth(nativeEvent.layout.width)}>Habit Cash</Text>
          </Animated.View>
        </View>
      </SafeAreaView>
      {children}
    </View>
  </WaveLayout.Provider>;
}

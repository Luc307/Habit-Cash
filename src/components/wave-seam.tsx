import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { nightInk } from './app-palette';
import { decorativeSvgProps } from './decorative-svg-props';
import { useAppForeground, useReducedMotion } from './motion';
import { useTheme } from './theme';

export const waveHeight = 36;
export const WaveLayout = createContext<((top: number, animate: boolean) => void) | null>(null);

// Matching periods let the entire background keep one phase across route and intro changes.
const path = 'M0 0H800V23C757 23 743 7 700 7S643 23 600 23S543 41 500 41S443 23 400 23C357 23 343 7 300 7S243 23 200 23S143 41 100 41S43 23 0 23Z';
const useNativeDriver = Platform.OS !== 'web';

export function WaveCanvas({ children, opening }: { children: ReactNode; opening?: Animated.Value }) {
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [phase] = useState(() => new Animated.Value(0));
  const [level] = useState(() => new Animated.Value(116));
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

  const place = useCallback((top: number, animate: boolean) => {
    const target = Math.max(-waveHeight, top);
    if (reduced || !animate) { level.setValue(target); return; }
    Animated.timing(level, {
      toValue: target, duration: 510, easing: Easing.bezier(.22, .76, .24, 1), isInteraction: false, useNativeDriver,
    }).start();
  }, [level, reduced]);

  const position = useMemo(() => {
    if (!opening || reduced) return level;
    const lift = opening.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
    return Animated.add(level, Animated.multiply(Animated.subtract(viewport * .2 - waveHeight / 2, level), lift));
  }, [level, opening, reduced, viewport]);

  const shift = phase.interpolate({ inputRange: [0, 1], outputRange: [-size.width, 0] });
  const edge = (inverted = false) => <View style={{ height: waveHeight, overflow: 'hidden', transform: inverted ? [{ scaleY: -1 }] : undefined }}>
    <Animated.View style={{ width: '200%', transform: [{ translateX: shift }] }}>
      <Svg width="100%" height={waveHeight} viewBox="0 0 800 44" preserveAspectRatio="none" {...decorativeSvgProps}>
        <Path d={path} fill={nightInk} />
      </Svg>
    </Animated.View>
  </View>;

  return <WaveLayout.Provider value={place}>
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
      {children}
    </View>
  </WaveLayout.Provider>;
}

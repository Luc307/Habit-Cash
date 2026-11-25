import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { nightInk } from './app-palette';
import { decorativeSvgProps } from './decorative-svg-props';
import { useReducedMotion } from './motion';

export const homeWaveHeight = 36;

// Two identical periods keep the visible curve continuous when the loop resets.
const path = 'M0 0H800V23C757 23 743 7 700 7S643 23 600 23S543 41 500 41S443 23 400 23C357 23 343 7 300 7S243 23 200 23S143 41 100 41S43 23 0 23Z';

export function WaveSeam({ height = homeWaveHeight, active = false, inverted = false }: {
  height?: number; active?: boolean; inverted?: boolean;
}) {
  const [period, setWidth] = useState(0);
  const reduced = useReducedMotion();
  const [phase] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!active || reduced) return;
    const wave = Animated.loop(Animated.timing(phase, {
      toValue: 1, duration: 5400, easing: Easing.linear,
      isInteraction: false, useNativeDriver: Platform.OS !== 'web',
    }));
    wave.start();
    return () => { wave.stop(); phase.setValue(0); };
  }, [active, phase, reduced]);
  return <View pointerEvents="none" {...decorativeSvgProps}
    onLayout={event => setWidth(event.nativeEvent.layout.width)}
    style={{ height, overflow: 'hidden', transform: inverted ? [{ scaleY: -1 }] : undefined }}>
    <Animated.View style={{ width: '200%', transform: [{ translateX: phase.interpolate({ inputRange: [0, 1], outputRange: [-period, 0] }) }] }}>
      <Svg width="100%" height={height} viewBox="0 0 800 44" preserveAspectRatio="none" {...decorativeSvgProps}>
        <Path d={path} fill={nightInk} />
      </Svg>
    </Animated.View>
  </View>;
}

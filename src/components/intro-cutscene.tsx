import { useEffect, useState } from 'react';
import { Animated, Easing, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/** A fictional market metaphor, never a view of the user's actual chart. */
export function IntroCutscene({ playing, reduced, duration }: { playing: boolean; reduced: boolean; duration: number }) {
  const { width, height } = useWindowDimensions();
  const [beat] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const size = Math.min(84, Math.max(42, (width - 56) / 4.65));
  const traceWidth = Math.min(600, width - 56);
  useEffect(() => {
    if (!playing) return;
    beat.setValue(reduced ? 1 : 0);
    if (reduced) return;
    const animation = Animated.timing(beat, { toValue: 1, duration: duration * .72, easing: Easing.linear, useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [playing, reduced, duration, beat]);
  const reveal = beat.interpolate({ inputRange: [0, .07, .3, 1], outputRange: [0, 0, 1, 1], extrapolate: 'clamp' });
  return <View accessible accessibilityLabel="Your work. A stock market. Turn daily effort into fictional stock. No real money." style={{ gap: height < 700 ? 22 : 30 }}>
    <View style={{ gap: 14 }}>
      <View accessible={false} style={{ width: 48, height: 4, backgroundColor: '#FF4D57' }} />
      <Text style={{ color: '#F8F0E1', fontSize: Math.min(38, size * .56), lineHeight: size * .65, letterSpacing: -size * .018, fontWeight: '900' }}>YOUR WORK.</Text>
    </View>
    <Animated.View style={{ opacity: reduced ? 1 : reveal, transform: [{ translateY: reduced ? 0 : reveal.interpolate({ inputRange: [0, .8, 1], outputRange: [20, -2, 0] }) }, { translateX: reduced ? 0 : reveal.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }] }}>
      <Text style={{ color: '#88ACFF', fontSize: size, lineHeight: size * .98, letterSpacing: -size * .035, fontWeight: '900' }}>A STOCK{`\n`}MARKET.</Text>
    </Animated.View>
    <View accessible={false} style={{ width: traceWidth, height: 76, overflow: 'hidden' }}>
      <Animated.View style={{ width: reduced ? traceWidth : beat.interpolate({ inputRange: [0, .14, .62, 1], outputRange: [0, 0, traceWidth, traceWidth], extrapolate: 'clamp' }), overflow: 'hidden' }}>
        <Svg width={traceWidth} height={76} viewBox="0 0 600 76"><Path d="M2 64L85 50L130 60L195 30L240 44L330 22L370 35L460 13L500 24L598 4" fill="none" stroke="#88ACFF" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" /><Path d="M85 50L130 60M195 30L240 44M330 22L370 35M460 13L500 24" fill="none" stroke="#FF4D57" strokeWidth={4} strokeLinecap="round" /></Svg>
      </Animated.View>
    </View>
    <Animated.View style={{ opacity: reduced ? 1 : beat.interpolate({ inputRange: [0, .28, .48, 1], outputRange: [0, 0, 1, 1], extrapolate: 'clamp' }), gap: 8 }}>
      <Text style={{ color: '#F8F0E1', fontSize: 18, lineHeight: 28 }}>Turn daily effort into fictional stock.</Text>
      <Text style={{ color: '#B4C2D8', fontSize: 13, lineHeight: 20 }}>No real money.</Text>
    </Animated.View>
  </View>;
}

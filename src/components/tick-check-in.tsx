import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import type { CheckInScene } from '../domain/progress-celebration';
import { money } from '../domain/model';
import { coolBlue, nightInk } from './app-palette';
import { AnimatedSvgPath, decorativeSvgProps } from './decorative-svg-props';
import { useAppForeground, useReducedMotion } from './motion';
import { Tick, type TickFace } from './tick';

const trail = 'M24 186H97C135 186 144 172 170 147S230 117 254 83S296 66 325 54';
const level = 'M24 186H325';
const beats = [0, .11, .21, .32, .44, .58, .70, .77, .86, 1];
const stockStart = .32;
const stockEnd = .69;
const stockMoney = (value: number) => money(value).replace('$ ', '$');
const sparks = Array.from({ length: 9 }, (_, index) => {
  const angle = index / 9 * Math.PI * 2;
  return { x: Math.cos(angle), y: Math.sin(angle) };
});

function StockPrice({ time, before, after, still }: { time: Animated.Value; before: number; after: number; still: boolean }) {
  const [price, setPrice] = useState(() => stockMoney(before));
  useEffect(() => {
    if (still) return;
    const id = time.addListener(({ value }) => {
      const fraction = Math.max(0, Math.min(1, (value - stockStart) / (stockEnd - stockStart)));
      setPrice(stockMoney(before + (after - before) * fraction));
    });
    return () => time.removeListener(id);
  }, [after, before, still, time]);
  return <Text style={styles.price} testID="tick-scene-stock">{still ? stockMoney(after) : price}</Text>;
}

export function TickCheckIn({ scene, onClose }: { scene: CheckInScene; onClose: () => void }) {
  const reduced = useReducedMotion();
  const foreground = useAppForeground();
  const { width, height } = useWindowDimensions();
  const [time] = useState(() => new Animated.Value(0));
  const [face, setFace] = useState<TickFace>('curious');
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const stageWidth = measuredWidth || Math.min(width - 36, 540);
  const stageHeight = Math.min(292, height * .37);
  const tickSize = Math.min(stageWidth * .53, stageHeight * .76, 210);
  const gain = scene.after - scene.before;
  const award = scene.awards.length > 0;
  const duration = reduced ? 2600 : award ? 3900 : scene.firstToday ? 2850 : 1920;
  const heading = scene.awards.find(item => item.kind === 'goal')?.title ?? scene.awards[0]?.title ?? 'Check-in saved';

  useEffect(() => {
    if (!foreground) { onClose(); return; }
    time.setValue(0);
    let previous: TickFace | undefined;
    const listener = time.addListener(({ value }) => {
      const next = value < .19 ? 'curious' : value < .67 ? 'focus' : 'delight';
      if (previous !== next) { previous = next; setFace(next); }
    });
    let disposed = false;
    let animation: Animated.CompositeAnimation | undefined;
    const play = (hold: boolean) => {
      if (disposed) return;
      animation = Animated.timing(time, { toValue: hold ? .91 : 1, duration: hold ? duration * .91 : duration,
        easing: Easing.linear, useNativeDriver: false, isInteraction: false });
      animation.start(({ finished }) => { if (finished && !hold) onClose(); });
    };
    if (Platform.OS === 'web') play(false);
    else void AccessibilityInfo.isScreenReaderEnabled().then(play, () => play(false));
    return () => { disposed = true; time.removeListener(listener); animation?.stop(); };
  }, [duration, foreground, onClose, time]);

  const at = (inputRange: number[], outputRange: number[]) => time.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  const x = (points: number[]) => at(beats, points.map(point => point * stageWidth));
  const y = (points: number[]) => at(beats, points.map(point => point * stageHeight));
  const resultOpacity = reduced ? 1 : at([.53, .73], [.65, 1]);
  const caption = scene.awards.map(item => item.kind === 'goal' ? `${stockMoney(item.value)} milestone. ${item.detail}`
    : scene.awards.length === 1 ? item.detail : item.title).join('  ·  ');
  const gainText = gain > 0 ? stockMoney(gain) : '';
  const arrow = gainText ? '+ ' + gainText : '';
  return <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={onClose}>
    <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: reduced ? 1 : at([0, .07, .92, 1], [.9, 1, 1, 0]) }]}>
      <SafeAreaView style={styles.safe} accessibilityViewIsModal>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.frame} testID="tick-check-in-scene">
          <View style={styles.header}>
            <Text accessibilityRole="header" accessibilityLabel={heading + '. ' + scene.title} numberOfLines={2} style={styles.heading}>{heading}</Text>
            <Text numberOfLines={2} style={styles.habit}>{scene.title}</Text>
          </View>
          <View style={{ height: stageHeight }} onLayout={({ nativeEvent }) => setMeasuredWidth(nativeEvent.layout.width)}
            pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
            <Svg width="100%" height={stageHeight} viewBox="0 0 360 244" preserveAspectRatio="none" {...decorativeSvgProps}>
              <Defs><RadialGradient id="check-in-light">
                <Stop offset="0" stopColor="#F89370" stopOpacity=".26" /><Stop offset="1" stopColor="#7386FF" stopOpacity="0" />
              </RadialGradient></Defs>
              <Circle cx={190} cy={107} r={128} fill="url(#check-in-light)" />
              <Path d="M24 125H325M24 186H325" stroke="#53658B" opacity={.52} fill="none" strokeDasharray="3 8" />
              <Path d={gain > 0 ? trail : level} stroke="#516A9A" strokeWidth={5} fill="none" strokeLinecap="round" />
              <AnimatedSvgPath d={gain > 0 ? trail : level} opacity={reduced ? 1 : at([.19, .32], [0, 1])}
                stroke={coolBlue} strokeWidth={5} fill="none" strokeLinecap="round"
                strokeDasharray="350 350" strokeDashoffset={reduced ? 0 : at([stockStart, stockEnd], [350, 0])} />
            </Svg>
            {!reduced && sparks.map(({ x: dx, y: dy }, index) => <Animated.View key={index} style={[styles.spark, {
              backgroundColor: index % 3 === 0 ? coolBlue : '#FFB88E', left: stageWidth * .72, top: stageHeight * .39,
              opacity: at([.68, .71, .88], [0, 1, 0]),
              transform: [{ translateX: at([.68, .88], [0, dx * stageWidth * .21]) }, { translateY: at([.68, .88], [0, dy * stageHeight * .39 + 8]) }],
            }]} />)}
            {!reduced && <Animated.View style={[styles.echo, {
              left: -21, top: -21, opacity: at([0, .07, .24, .37], [0, 1, 1, 0]),
              transform: [
                { translateX: at([0, .14, .25, .37], [.79, .73, .57, .62].map(part => part * stageWidth)) },
                { translateY: at([0, .14, .25, .37], [.91, .84, .67, .55].map(part => part * stageHeight)) },
                { rotate: time.interpolate({ inputRange: [0, .18, .29, 1], outputRange: ['14deg', '-12deg', '9deg', '9deg'] }) },
              ],
            }]}>
              <Svg width={26} height={26} viewBox="0 0 26 26" {...decorativeSvgProps}>
                <Path d="m5 13 5 5 11-11" fill="none" stroke={nightInk} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </Animated.View>}
            <Animated.View testID="tick-check-in-actor" style={{
              position: 'absolute', left: -tickSize / 2, top: -tickSize * 18 / 44,
              transform: [
                { translateX: reduced ? stageWidth * .61 : x([.25, .26, .48, .57, .64, .73, .80, .74, .70, .70]) },
                { translateY: reduced ? stageHeight * .44 : y(gain > 0 ? [.58, .63, .35, .61, .49, .29, .12, .42, .40, .40] : [.58, .63, .35, .61, .48, .48, .37, .55, .51, .51]) },
                { rotate: reduced ? '0deg' : time.interpolate({ inputRange: beats, outputRange: ['-7deg', '-14deg', '19deg', '10deg', '-20deg', '-22deg', '-14deg', '9deg', '0deg', '0deg'] }) },
                { scaleX: reduced ? 1 : at(beats, [.72, .89, 1.1, 1.1, .97, .82, .88, 1.15, 1.06, 1.06]) },
                { scaleY: reduced ? 1 : at(beats, [.72, .56, 1.22, .89, 1, .88, 1.12, .83, 1.06, 1.06]) },
              ],
            }}><Tick face={reduced ? 'delight' : face} size={tickSize} /></Animated.View>
          </View>
          <Animated.View style={[styles.result, { opacity: resultOpacity }]}>
            <View accessible accessibilityLabel={`Fictional stock ${stockMoney(scene.after)}${gainText ? ', up ' + gainText : ''}`}
              style={styles.readout}>
              <StockPrice time={time} before={scene.before} after={scene.after} still={reduced} />
              {arrow && <Animated.Text style={[styles.gain, { opacity: reduced ? 1 : at([.58, .73], [0, 1]) }]}>{arrow}</Animated.Text>}
            </View>
            <Text style={styles.caption}>{caption || 'Fictional stock'}</Text>
          </Animated.View>
          <Pressable testID="tick-check-in-continue" accessibilityRole="button"
            accessibilityHint={`Fictional stock ${stockMoney(scene.after)}`} onPress={onClose}
            style={({ pressed }) => [styles.continue, pressed && { opacity: .73 }]}>
            <Text style={styles.continueText}>Continue</Text>
          </Pressable>
        </View>
        </ScrollView>
      </SafeAreaView>
    </Animated.View>
  </Modal>;
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: nightInk },
  safe: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 8 },
  frame: { width: '100%', maxWidth: 540, alignSelf: 'center', gap: 10 },
  header: { alignItems: 'center', gap: 4 },
  heading: { color: '#FFF9F1', fontSize: 37, lineHeight: 42, fontWeight: '900', textAlign: 'center', letterSpacing: -1.1 },
  habit: { color: coolBlue, fontSize: 16, textAlign: 'center', fontWeight: '600' },
  echo: { position: 'absolute', width: 42, height: 42, borderRadius: 13, backgroundColor: coolBlue, alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute', width: 7, height: 7, borderRadius: 2 },
  result: { alignItems: 'center', gap: 5 },
  readout: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'center', gap: 9 },
  price: { color: '#FFF9F1', fontSize: 34, fontWeight: '900', fontVariant: ['tabular-nums'] },
  gain: { color: '#FFBA9D', fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  caption: { color: coolBlue, fontSize: 14, textAlign: 'center' },
  continue: { minHeight: 48, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 25, marginTop: 7, borderRadius: 25, backgroundColor: coolBlue },
  continueText: { color: nightInk, fontSize: 16, fontWeight: '800' },
});

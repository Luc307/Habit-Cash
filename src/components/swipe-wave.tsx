import { StyleSheet } from 'react-native';
import Reanimated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { nightInk } from './app-palette';
import { decorativeSvgProps } from './decorative-svg-props';

export type TabWave = { leftIndex: number; leftLevel: number; rightLevel: number };
const WavePath = Reanimated.createAnimatedComponent(Path);
const waveSamples = 80;
const waveLevels = [23, 41, 23, 7, 23];

function ease(value: number) {
  'worklet';
  return value * value * (3 - 2 * value);
}

function wavePath(width: number, height: number, ratio: number, phase: number, left: number, right: number, rebound: number) {
  'worklet';
  const seam = width * (1 - ratio);
  const ramp = Math.min(64, width * .18, seam, width - seam);
  let d = `M0 ${-height * 2}H${width}`;
  for (let i = waveSamples; i >= 0; i--) {
    const x = width * i / waveSamples;
    const period = (i / waveSamples + 1 - phase) % 1 * 4;
    const segment = Math.floor(period);
    const crest = waveLevels[segment] + (waveLevels[segment + 1] - waveLevels[segment]) * ease(period - segment);
    // Flatten at the resting edges so the animated path hands back to the usual wave.
    const blend = ratio <= 0 ? 0 : ratio >= 1 ? 1 : ramp > 0
      ? ease(Math.max(0, Math.min(1, (x - seam + ramp) / (2 * ramp))))
      : Number(x >= seam);
    const y = left + (right - left) * blend + crest * height / 44 + rebound;
    d += `L${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`;
  }
  return d + 'Z';
}

export function SwipeWave({ width, height, shape, position, phase, rebound }: {
  width: number; height: number; shape: SharedValue<TabWave | null>;
  position: SharedValue<number>; phase: SharedValue<number>; rebound: SharedValue<number>;
}) {
  const animatedProps = useAnimatedProps(() => {
    const wave = shape.value;
    if (!wave || width <= 0) return { d: '' };
    const ratio = Math.max(0, Math.min(1, position.value - wave.leftIndex));
    return { d: wavePath(width, height, ratio, phase.value, wave.leftLevel, wave.rightLevel, rebound.value) };
  });
  return <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} {...decorativeSvgProps}>
    <WavePath testID="swipe-wave" fill={nightInk} animatedProps={animatedProps} />
  </Svg>;
}

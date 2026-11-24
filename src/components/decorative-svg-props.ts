import { createElement, forwardRef, type ComponentProps } from 'react';
import { Animated, Platform } from 'react-native';
import { Path } from 'react-native-svg';

export const decorativeSvgProps = Platform.OS === 'web'
  ? { 'aria-hidden': true }
  : { accessible: false };

export const AnimatedSvgPath = Animated.createAnimatedComponent(forwardRef<Path, ComponentProps<typeof Path> & { collapsable?: boolean }>(
  function SvgPath(props, ref) {
    const svg = { ...props };
    delete svg.collapsable;
    return createElement(Path, { ...svg, ref });
  },
));

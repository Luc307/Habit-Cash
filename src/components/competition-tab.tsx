import { useCallback, useId, type ReactNode } from 'react';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { Modal, Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
import Animated, { type CSSAnimationProperties } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { useReducedMotion } from './motion';
import { Button, Icon, Screen, useTheme } from './ui';

export function useDeveloperShortcut(open: () => void, enabled = true) {
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'web' || !enabled) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.key !== 'D' || !event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"], [role="dialog"]'))) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      open();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [enabled, open]));
}

export function CompetitionTab({ title, emblem, summary, children }: { title: string; emblem: ReactNode; summary?: string; children: ReactNode }) {
  const { height } = useWindowDimensions();
  return <Screen title={title} fill scrollEnabled={false}>
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: height < 480 ? 8 : 14 }}>
      {emblem}
      {summary ? <CompetitionCaption>{summary}</CompetitionCaption> : null}
    </View>
    <View style={{ gap: 8, marginBottom: height < 480 ? 6 : 14 }}>{children}</View>
  </Screen>;
}

export function useCompetitionEmblemSize() {
  const { width, height } = useWindowDimensions();
  return Math.max(44, Math.min(240, width * .62, (height - 310) * .66));
}

export function CompetitionCaption({ children }: { children: ReactNode }) {
  const { colors, styles } = useTheme();
  const { height } = useWindowDimensions();
  return <Text style={[styles.text, { color: colors.secondary, textAlign: 'center', fontSize: height < 480 ? 14 : 17, lineHeight: height < 480 ? 19 : 24 }]} numberOfLines={2}>{children}</Text>;
}

const lightDrift = {
  animationName: {
    from: { opacity: .32, transform: [{ translateX: -8 }, { translateY: 4 }] },
    to: { opacity: .65, transform: [{ translateX: 8 }, { translateY: -4 }] },
  },
  animationDuration: '9s',
  animationTimingFunction: 'ease-in-out',
  animationDirection: 'alternate',
  animationIterationCount: 'infinite',
} satisfies CSSAnimationProperties;

export function CompetitionEmblemLight({ children, size }: { children: ReactNode; size: number }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion(), focused = useIsFocused();
  const gradient = useId().replace(/:/g, '');
  const spread = Math.min(36, size * .16);
  return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <Animated.View pointerEvents="none" aria-hidden style={[
      { position: 'absolute', top: -spread, bottom: -spread, left: -spread, right: -spread, opacity: .32 },
      !reduced && lightDrift,
      !reduced && { animationPlayState: focused ? 'running' : 'paused' },
    ]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Defs><RadialGradient id={gradient}>
          <Stop offset=".42" stopColor={colors.accent} stopOpacity=".65" />
          <Stop offset="1" stopColor={colors.accent} stopOpacity="0" />
        </RadialGradient></Defs>
        <Circle cx="50" cy="50" r="50" fill={`url(#${gradient})`} />
      </Svg>
    </Animated.View>
    {children}
  </View>;
}

export function CompetitionEmblem({ name, onShortcut }: { name: string; onShortcut?: () => void }) {
  const { colors, isDark } = useTheme();
  const size = useCompetitionEmblemSize();
  const icon = <CompetitionEmblemLight size={size}>
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: isDark ? colors.selected : colors.text, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={size * .48} color={isDark ? colors.text : colors.surface} />
    </View>
  </CompetitionEmblemLight>;
  return onShortcut ? <Pressable accessible accessibilityLabel={name} accessibilityHint="Touch and hold to open developer tools" onLongPress={onShortcut}>{icon}</Pressable> : icon;
}

export function CompetitionDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <Modal visible animationType="fade" onRequestClose={onClose}>
    <View style={{ flex: 1 }} accessibilityViewIsModal>
      <Screen title={title} showAccount={false}>
        <Button quiet onPress={onClose} style={{ alignSelf: 'flex-start' }}>Close</Button>
        {children}
      </Screen>
    </View>
  </Modal>;
}

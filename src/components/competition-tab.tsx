import { useCallback, useState, type ReactNode } from 'react';
import { useFocusEffect } from 'expo-router';
import { Animated, Easing, Modal, Platform, Pressable, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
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

export function BreathingEmblem({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  useFocusEffect(useCallback(() => {
    if (reduced) return;
    const timing = { easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web', isInteraction: false };
    const breath = Animated.loop(Animated.sequence([
      Animated.timing(scale, { ...timing, toValue: 1.024, duration: 3200 }),
      Animated.timing(scale, { ...timing, toValue: 1, duration: 3800 }),
    ]));
    breath.start();
    return () => { breath.stop(); scale.setValue(1); };
  }, [reduced, scale]));
  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
}

export function CompetitionEmblem({ name, onShortcut }: { name: string; onShortcut?: () => void }) {
  const { colors, isDark } = useTheme();
  const size = useCompetitionEmblemSize();
  const icon = <BreathingEmblem style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: isDark ? colors.selected : colors.text, alignItems: 'center', justifyContent: 'center' }}>
    <Icon name={name} size={size * .48} color={isDark ? colors.text : colors.surface} />
  </BreathingEmblem>;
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

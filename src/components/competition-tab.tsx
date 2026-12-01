import { useCallback, type ReactNode } from 'react';
import { useFocusEffect } from 'expo-router';
import { Modal, Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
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

export function CompetitionTab({ title, emblem, summary, children }: { title: string; emblem: ReactNode; summary: string; children: ReactNode }) {
  const { colors, styles } = useTheme();
  const { height } = useWindowDimensions();
  const lineHeight = height < 480 ? 19 : 24;
  return <View style={{ flexGrow: 1, alignItems: 'center', gap: 24 }}>
    <View style={{ flexGrow: 1, width: '100%', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      {emblem}
      <Text accessibilityRole="header" style={[styles.title, { fontSize: 40, letterSpacing: -1.1, textAlign: 'center' }]}>{title}</Text>
      <Text style={[styles.text, { color: colors.secondary, textAlign: 'center', fontSize: height < 480 ? 14 : 17, lineHeight }]}>{summary}</Text>
    </View>
    <View style={{ width: '100%', maxWidth: 320, gap: 14 }}>{children}</View>
  </View>;
}

export function useCompetitionEmblemSize() {
  const { width, height } = useWindowDimensions();
  return Math.min(Math.round(width * .62), 184, Math.max(96, height - 558));
}

export function CompetitionEmblem({ name, onShortcut }: { name: string; onShortcut?: () => void }) {
  const { colors } = useTheme();
  const size = useCompetitionEmblemSize();
  const icon = <View style={{ width: size + 56, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <Icon name={name} size={size * .68} color={colors.accent} />
  </View>;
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

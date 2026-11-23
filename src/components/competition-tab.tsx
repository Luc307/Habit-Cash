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

export function CompetitionTab({ title, emblem, summary, children }: { title: string; emblem: ReactNode; summary?: ReactNode; children: ReactNode }) {
  const { styles } = useTheme();
  return <Screen title={title} fill scrollEnabled={false}>
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 }}>
      {emblem}
      {typeof summary === 'string' ? <Text style={[styles.small, { textAlign: 'center' }]} numberOfLines={2}>{summary}</Text> : summary}
    </View>
    <View style={{ gap: 8 }}>{children}</View>
  </Screen>;
}

export function CompetitionEmblem({ name, onShortcut }: { name: string; onShortcut?: () => void }) {
  const { colors, isDark } = useTheme();
  const { height } = useWindowDimensions();
  const size = Math.max(54, Math.min(136, (height - 275) * .42));
  const icon = <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: isDark ? colors.selected : colors.text, alignItems: 'center', justifyContent: 'center' }}>
    <Icon name={name} size={size * .48} color={isDark ? colors.text : colors.surface} />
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

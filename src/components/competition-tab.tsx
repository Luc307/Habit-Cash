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

export function CompetitionTab({ title, switcher, emblem, summary, children, back = false }: { title: string; switcher: ReactNode; emblem: ReactNode; summary?: string; children: ReactNode; back?: boolean }) {
  const { height } = useWindowDimensions();
  return <Screen title={title} fill back={back} showAccount={!back}>
    {switcher}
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

export function CompetitionEmblem({ name, onShortcut }: { name: string; onShortcut?: () => void }) {
  const { colors, isDark } = useTheme();
  const size = useCompetitionEmblemSize();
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

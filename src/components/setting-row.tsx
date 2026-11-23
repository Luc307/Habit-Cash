import type { ComponentProps, ReactNode } from 'react';
import { Switch, Text, View } from 'react-native';
import { useTheme } from './ui';

export function SettingRow({ label, description, children }: { label: string; description?: string; children: ReactNode }) {
  const { colors, styles } = useTheme();
  return <View style={{
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16,
    minHeight: 52, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.divider,
  }}>
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={[styles.text, { fontWeight: '600' }]}>{label}</Text>
      {description && <Text style={styles.small}>{description}</Text>}
    </View>
    {children}
  </View>;
}

export function SettingSwitch(props: ComponentProps<typeof Switch>) {
  const { colors, isDark } = useTheme();
  return <Switch {...props} trackColor={{ false: colors.controlBorder, true: colors.accent }}
    ios_backgroundColor={colors.controlBorder} thumbColor={props.value && isDark ? colors.background : '#FFFFFF'} />;
}

import { Pressable, View } from 'react-native';
import { CATEGORY_PALETTE } from '../domain/categories';
import { Icon, useTheme } from './ui';

export function ColorPicker({ value, onChange, disabled = false }: { value: string; onChange: (color: string) => void; disabled?: boolean }) {
  const { colors } = useTheme();
  const options = CATEGORY_PALETTE.some(option => option.color === value) ? CATEGORY_PALETTE : [...CATEGORY_PALETTE, { color: value, name: 'Saved color' }];
  return <View accessibilityRole="radiogroup" accessibilityLabel="Objective color" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{options.map(({ color, name }) => <Pressable key={color} accessibilityRole="radio" accessibilityLabel={name} aria-checked={value === color} accessibilityState={{ checked: value === color, disabled }} disabled={disabled} onPress={() => onChange(color)} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 12, padding: 4, borderWidth: 2, borderColor: value === color ? colors.text : 'transparent', opacity: disabled ? .45 : pressed ? .65 : 1 })}><View style={{ flex: 1, borderRadius: 7, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>{value === color && <Icon name="Check" color={colors.background} size={22} />}</View></Pressable>)}</View>;
}

import { Pressable, View } from 'react-native';
import { CategoryIcon } from '../components/action-card';
import { Copy, Heading, Icon, Screen, useTheme } from '../components/ui';
import { useStore } from '../data/store';
import { CATEGORY_COLORS, categoryChoices } from '../domain/categories';

export default function Categories() {
  const { colors, styles } = useTheme();
  const { state, busy, act } = useStore();
  return <Screen back title="Categories">{state && categoryChoices(state.categories).map(category => {
    const selected = state.preferences.categoryColors?.[category.id] ?? category.color;
    return <View key={category.id} style={{ gap: 12 }}>
      <View style={styles.row}><CategoryIcon categoryId={category.categoryId} /><Heading>{category.name}</Heading></View>
      <View style={styles.row}>{CATEGORY_COLORS.map(color => <Pressable key={color} accessibilityRole="radio" accessibilityLabel={`${category.name}: ${color}`} aria-checked={selected === color} accessibilityState={{ checked: selected === color, disabled: busy }} disabled={busy} onPress={() => { void act(s => { s.preferences.categoryColors = { ...s.preferences.categoryColors, [category.id]: color }; }); }} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 12, backgroundColor: `${color}25`, borderWidth: 1, borderColor: selected === color ? color : colors.divider, alignItems: 'center', justifyContent: 'center', opacity: busy ? .45 : pressed ? .65 : 1 })}>{selected === color ? <Icon name="Check" color={color} /> : <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: color }} />}</Pressable>)}</View>
    </View>;
  })}<Copy small>Choose an icon color for each category.</Copy></Screen>;
}

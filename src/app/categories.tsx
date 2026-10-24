import { View } from 'react-native';
import { ColorPicker } from '../components/color-picker';
import { CategoryIcon } from '../components/action-card';
import { Copy, Heading, Screen, useTheme } from '../components/ui';
import { useStore } from '../data/store';
import { categoryChoices } from '../domain/categories';

export default function Categories() {
  const { styles } = useTheme();
  const { state, busy, act } = useStore();
  return <Screen back title="Categories">{state && categoryChoices(state.categories).map(category => {
    const selected = state.preferences.categoryColors?.[category.id] ?? category.color;
    return <View key={category.id} style={{ gap: 12 }}>
      <View style={styles.row}><CategoryIcon categoryId={category.categoryId} /><Heading>{category.name}</Heading></View>
      <ColorPicker value={selected} disabled={busy} onChange={color => { void act(s => { s.preferences.categoryColors = { ...s.preferences.categoryColors, [category.id]: color }; }); }} />
    </View>;
  })}<Copy small>Choose a default color for each category. Objectives with their own color keep it.</Copy></Screen>;
}

import { View } from 'react-native';
import { CategoryIcon } from '../components/action-card';
import { Heading, Screen, useTheme } from '../components/ui';
import { useStore } from '../data/store';
import { categoryChoices } from '../domain/categories';

export default function Categories() {
  const { styles } = useTheme();
  const { state } = useStore();
  return <Screen back title="Categories">{state && categoryChoices(state.categories).map(category => (
    <View key={category.id} style={styles.row}><CategoryIcon categoryId={category.categoryId} /><Heading>{category.name}</Heading></View>
  ))}</Screen>;
}

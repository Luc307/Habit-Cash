import { useLocalSearchParams } from 'expo-router';
import { ObjectiveEditor } from '../components/objective-editor';
import { Copy, Screen } from '../components/ui';
import { useStore } from '../data/store';
import { taskExpired } from '../domain/model';

export default function Editor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state, now } = useStore();
  if (!state) return <Screen title="Create" back compact />;
  const item = state.items.find(i => i.id === id && !i.deleted && !taskExpired(state, i, now));
  if (id && !item) return <Screen back compact title="Not found"><Copy>This action no longer exists.</Copy></Screen>;
  return <ObjectiveEditor key={id ?? 'new'} item={item} />;
}

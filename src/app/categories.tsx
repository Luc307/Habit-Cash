import { useState } from 'react';
import { View } from 'react-native';
import { Button, Copy, Divider, Field, Heading, Screen, styles } from '../components/ui';
import { useStore } from '../data/store';
import { AXES, saveCategory, type Axis } from '../domain/model';
export default function Categories() {
  const { state, busy, act } = useStore();
  const [name, setName] = useState(''), [axis, setAxis] = useState<Axis>('Mind'), [id, setId] = useState<string>();
  return <Screen back title="Categories"><Divider />{state?.categories.map(c => <Button key={c.id} onPress={() => { setId(c.id); setName(c.name); setAxis(c.versions.at(-1)!.axis); }}>{c.name} · {c.versions.at(-1)!.axis}</Button>)}<Heading>{id ? 'Edit category' : 'New category'}</Heading><Field label="Category name" value={name} onChangeText={setName} /><Copy>Radar axis</Copy><View style={styles.row}>{AXES.map(a => <Button key={a} selected={axis === a} onPress={() => setAxis(a)}>{a}</Button>)}</View><Copy small>Axis changes begin tomorrow after your first run. Historical plans keep their original axis.</Copy><Button disabled={busy} onPress={async () => { if (await act((s, at) => saveCategory(s, name, axis, at, id))) { setName(''); setId(undefined); } }}>Save category</Button>{id && <Button quiet onPress={() => { setId(undefined); setName(''); }}>Cancel editing</Button>}</Screen>;
}

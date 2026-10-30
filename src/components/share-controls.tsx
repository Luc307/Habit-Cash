import { View } from 'react-native';
import { Button, useTheme } from './ui';
import { useStore } from '../data/store';
export function ShareControls() {
  const { styles } = useTheme();
  const { state, act } = useStore(); if (!state) return null;
  const p = state.preferences;
  return <><View style={styles.row}>{([1, 7, 30, 90] as const).map(d => <Button key={d} selected={p.days === d} onPress={() => { void act(s => { s.preferences.days = d; }); }}>{d}D</Button>)}</View><View style={styles.row}><Button selected={!p.zero} onPress={() => { void act(s => { s.preferences.zero = false; }); }}>Auto</Button><Button selected={p.zero} onPress={() => { void act(s => { s.preferences.zero = true; }); }}>From zero</Button></View></>;
}

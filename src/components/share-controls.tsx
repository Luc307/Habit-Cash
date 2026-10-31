import { View } from 'react-native';
import { Button, useTheme } from './ui';
import { useStore } from '../data/store';
export function ShareControls({ inspect, onInspectChange, days, zero, timeMatches = true, scaleMatches = true, onDaysChange, onZeroChange }: { inspect?: boolean; onInspectChange?: (inspect: boolean) => void; days?: 1 | 7 | 30 | 90; zero?: boolean; timeMatches?: boolean; scaleMatches?: boolean; onDaysChange?: (days: 1 | 7 | 30 | 90) => void; onZeroChange?: (zero: boolean) => void }) {
  const { styles } = useTheme();
  const { state, act } = useStore(); if (!state) return null;
  const p = state.preferences;
  const selectedDays = days ?? p.days, selectedZero = zero ?? p.zero;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 26 }}>
    <View style={{ flexGrow: 1, gap: 26 }}>
      <View style={styles.row}>{([1, 7, 30, 90] as const).map(d => <Button key={d} selected={timeMatches && selectedDays === d} onPress={() => { onDaysChange?.(d); void act(s => { s.preferences.days = d; }); }}>{d}D</Button>)}</View>
      <View style={styles.row}><Button selected={scaleMatches && !selectedZero} onPress={() => { onZeroChange?.(false); void act(s => { s.preferences.zero = false; }); }}>Auto</Button><Button selected={scaleMatches && selectedZero} onPress={() => { onZeroChange?.(true); void act(s => { s.preferences.zero = true; }); }}>From zero</Button></View>
    </View>
    {onInspectChange && <View style={[styles.row, { flexGrow: 1, justifyContent: 'flex-end' }]}>
      <Button selected={!inspect} onPress={() => onInspectChange(false)}>Scroll</Button>
      <Button selected={inspect} onPress={() => onInspectChange(true)}>Values</Button>
    </View>}
  </View>;
}

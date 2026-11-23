import { Text, View } from 'react-native';
import type { RankedMatch } from '../domain/ranked';
import { Button, Copy, useTheme } from './ui';

export function RankedDevTools({ testing, match, disabled, lobby, onCreate, onCreateLobby, onStart, onProgress, onFinish, onReset }: { testing: boolean; match: RankedMatch | null; disabled: boolean; lobby: boolean; onCreate: () => void; onCreateLobby: () => void; onStart: () => void; onProgress: (user: string) => void; onFinish: () => void; onReset: () => void }) {
  const { styles } = useTheme();
  return <View style={{ gap: 12 }}>
    <Copy small>Private simulation on this device. Real matches, rating and habits stay unchanged.</Copy>
      {!testing ? <><Button disabled={disabled} onPress={onCreateLobby}>Create test lobby</Button><Button disabled={disabled} onPress={onCreate}>Create test match</Button></> : <>
        {lobby && <Button disabled={disabled} onPress={onStart}>Start test round now</Button>}
        {!lobby && match?.players.map(player => <View key={player.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Text style={[styles.small, { flex: 1 }]}>{player.name} · +{player.score}%</Text><Button onPress={() => onProgress(player.id)}>Add +5%</Button></View>)}
        {match && !lobby && <Button onPress={onFinish}>Finish test match</Button>}
        <Button quiet onPress={onReset}>Exit test mode</Button>
      </>}
  </View>;
}

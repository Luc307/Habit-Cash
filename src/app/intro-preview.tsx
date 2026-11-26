import { Link } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { SessionIntro } from '../components/session-intro';
import { Button, Screen, useTheme } from '../components/ui';

export default function IntroPreview() {
  const [replay, setReplay] = useState(0);
  const { styles } = useTheme();

  return <SessionIntro key={replay} ready preview>
    <Screen title="Intro preview">
      <Text style={styles.text}>Watch Tick hop into the return opening. Tap the scene to skip it.</Text>
      <View style={{ gap: 16 }}>
        <Button onPress={() => setReplay(value => value + 1)}>Replay return opening</Button>
        <Link href="/introduction-preview" style={styles.text}>Meet Tick in the first-use introduction</Link>
        <Link href="/" style={styles.text}>Back to app</Link>
      </View>
    </Screen>
  </SessionIntro>;
}

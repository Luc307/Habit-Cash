import { Link } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { SessionIntro } from '../components/session-intro';
import { TickCheckIn } from '../components/tick-check-in';
import { Button, Screen, useTheme } from '../components/ui';

export default function IntroPreview() {
  const [replay, setReplay] = useState(0);
  const [checkIn, setCheckIn] = useState(false);
  const closeCheckIn = useCallback(() => setCheckIn(false), []);
  const { styles } = useTheme();

  return <SessionIntro key={replay} ready preview>
    <Screen title="Intro preview">
      <Text style={styles.text}>Watch Tick hop into the return opening. Tap the scene to skip it.</Text>
      <View style={{ gap: 16 }}>
        <Button onPress={() => setReplay(value => value + 1)}>Replay return opening</Button>
        <Button onPress={() => setCheckIn(true)}>Replay check-in scene</Button>
        <Link href="/introduction-preview" style={styles.text}>Meet Tick in the first-use introduction</Link>
        <Link href="/" style={styles.text}>Back to app</Link>
      </View>
    </Screen>
    {checkIn && <TickCheckIn onClose={closeCheckIn}
      scene={{ kind: 'check-in', id: 'preview', title: '10-minute walk', before: 100, after: 102.4, firstToday: true, awards: [] }} />}
  </SessionIntro>;
}

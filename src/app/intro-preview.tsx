import { Link } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { SessionIntro } from '../components/session-intro';
import { Button, Screen, useTheme } from '../components/ui';

export default function IntroPreview() {
  const [replay, setReplay] = useState(0);
  const { styles } = useTheme();

  return <SessionIntro key={replay} ready preview>
    <Screen title="Intro preview" showAccount={false}>
      <Text style={styles.text}>Preview the long opening animation. Appearance follows your device settings. On desktop, press 7 to toggle light and dark mode.</Text>
      <View style={{ gap: 16 }}>
        <Button onPress={() => setReplay(value => value + 1)}>Replay long intro</Button>
        <Link href="/" style={styles.text}>Back to app</Link>
      </View>
    </Screen>
  </SessionIntro>;
}

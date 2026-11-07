import { Link } from 'expo-router';
import { FirstUseTourProvider, useFirstUseTour } from '../components/first-use-tour';
import { Button, Copy, Screen, useTheme } from '../components/ui';

export default function IntroductionPreview() {
  return <FirstUseTourProvider preview><PreviewControls /></FirstUseTourProvider>;
}

function PreviewControls() {
  const { replay } = useFirstUseTour();
  const { styles } = useTheme();
  return <Screen title="Introduction preview" showAccount={false}>
    <Copy>Preview the first-use introduction. Choices here are temporary.</Copy>
    <Button onPress={replay}>Replay introduction</Button>
    <Link href="/" style={styles.text}>Back to app</Link>
  </Screen>;
}

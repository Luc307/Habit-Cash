import { router } from 'expo-router';
import { Button, Copy, Divider, Heading, Screen } from '../../components/ui';
export default function Competitive() { return <Screen title="Competitive"><Divider /><Heading>Under construction.</Heading><Copy>For now: you vs. you.</Copy><Button onPress={() => router.replace('/')}>Back to Home</Button></Screen>; }

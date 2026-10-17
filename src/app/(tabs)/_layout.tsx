import { Tabs } from 'expo-router';
import { useFeedback } from '../../components/feedback';
import { colors, Icon } from '../../components/ui';

export default function TabLayout() {
  const feedback = useFeedback();
  return <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background }, tabBarActiveTintColor: colors.mint, tabBarInactiveTintColor: colors.text, tabBarStyle: { backgroundColor: colors.background, borderTopColor: colors.divider, minHeight: 74, paddingTop: 8, paddingBottom: 12 }, tabBarLabelStyle: { fontSize: 10, marginTop: 3 }, animation: 'none' }}>
    {(['index', 'habits', 'tracking', 'competitive'] as const).map((name, i) => { const title = ['Home', 'Habits', 'Tracking', 'Competitive'][i]; return <Tabs.Screen listeners={{ tabPress: () => feedback('tap') }} key={name} name={name} options={{ title, tabBarIcon: ({ color }) => <Icon name={title} color={String(color)} /> }} />; })}
  </Tabs>;
}

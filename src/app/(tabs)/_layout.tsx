import { Tabs } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import { Keyboard, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFeedback } from '../../components/feedback';
import { Icon, useTheme } from '../../components/ui';
import { GlassSurface } from '../../components/glass-surface';

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

function GlassTabs({ state, descriptors, navigation }: BottomTabBarProps) {
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  if (keyboard) return null;
  const margin = Math.max(12, (width - 592) / 2);
  return <View style={{ position: 'absolute', left: margin, right: margin, bottom: Math.max(insets.bottom, 12), borderRadius: 38, boxShadow: isDark ? '0 8px 28px #00000055' : '0 8px 28px #285B9B24' }}>
    <GlassSurface style={{ borderRadius: 38, padding: 6, flexDirection: 'row', gap: 2 }}>
      {state.routes.map((route, index) => {
        const selected = index === state.index;
        const title = descriptors[route.key].options.title ?? route.name;
        const tint = selected ? isDark ? '#91C6FF' : '#FFFFFF' : colors.secondary;
        return <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={title} accessibilityState={{ selected }} aria-selected={selected}
          onPress={() => { const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true }); if (!selected && !event.defaultPrevented) navigation.navigate(route.name, route.params); }}
          onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
          style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 60, borderRadius: 31, justifyContent: 'center', alignItems: 'center', gap: 5, backgroundColor: 'transparent', borderWidth: 1, borderColor: 'transparent', opacity: pressed ? .75 : 1, overflow: 'hidden' })}>
          {selected && <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}><GlassSurface selected style={{ flex: 1, borderRadius: 30 }} /></View>}
          <Icon name={title} color={tint} size={23} />
          <Text numberOfLines={1} style={{ color: tint, zIndex: 1, fontSize: width < 360 ? 10 : 12, fontWeight: '500' }}>{title}</Text>
        </Pressable>;
      })}
    </GlassSurface>
  </View>;
}
export default function TabLayout() {
  const feedback = useFeedback();
  const { colors } = useTheme();
  return <Tabs tabBar={props => <GlassTabs {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background }, animation: 'none' }}>
    {(['index', 'habits', 'tracking', 'competitive'] as const).map((name, i) => <Tabs.Screen key={name} name={name} listeners={{ tabPress: () => feedback('tap') }} options={{ title: ['Home', 'Habits', 'Tracking', 'Competitive'][i] }} />)}
  </Tabs>;
}

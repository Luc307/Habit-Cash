import { useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { Button, Copy, Icon, useTheme } from './ui';
import { CompetitiveDevTools } from './competitive-dev-tools';
import { useFeedback } from './feedback';

export function CommunityEntry({ disabled, onCreate, onJoin }: { disabled: boolean; onCreate: () => void; onJoin: () => void }) {
  const { colors, styles, isDark } = useTheme();
  const { height } = useWindowDimensions();
  const feedback = useFeedback();
  const [rules, setRules] = useState(false);
  const size = height < 740 ? 96 : 144;
  return <View style={{ flex: 1, justifyContent: 'center', gap: 28 }}>
    <View style={{ alignItems: 'center', gap: 20 }}>
      <View accessible accessibilityLabel="Community" style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1, borderColor: colors.divider, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: size - 20, height: size - 20, borderRadius: size / 2, backgroundColor: isDark ? colors.selected : colors.text, alignItems: 'center', justifyContent: 'center' }}><Icon name="Community" size={size * .48} color={isDark ? colors.text : colors.surface} /></View>
      </View>
      <Text style={[styles.small, { textAlign: 'center' }]}>1–30 day rounds · 2–20 players</Text>
    </View>
    <View style={{ gap: 12 }}>
      <Button disabled={disabled} onPress={onCreate} textColor={colors.background} style={{ minHeight: 64, alignItems: 'center', backgroundColor: colors.highlight, borderColor: colors.highlight }}>Create community</Button>
      <Button disabled={disabled} onPress={onJoin} style={{ minHeight: 56, alignItems: 'center' }}>Join with code</Button>
      <Pressable accessibilityRole="button" accessibilityLabel="Round rules" accessibilityState={{ expanded: rules }} onPress={() => { feedback('tap'); setRules(value => !value); }} style={({ pressed }) => [styles.control, { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: pressed ? .65 : 1 }]}>
        <Text style={styles.small}>Round rules</Text><View style={{ transform: [{ rotate: rules ? '90deg' : '0deg' }] }}><Icon name="Chevron" size={14} color={colors.secondary} /></View>
      </Pressable>
    </View>
    {rules && <View style={{ gap: 24, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 24 }}>
      <Copy small>Placement changes stock by up to +30% or −10%. Leaving an active round costs 10%. One community at a time.</Copy>
      <CompetitiveDevTools />
    </View>}
  </View>;
}

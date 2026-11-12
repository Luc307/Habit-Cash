import { Text, useWindowDimensions, View } from 'react-native';
import { Button, Copy, Icon, useTheme } from './ui';
import { CompetitiveDevTools } from './competitive-dev-tools';

export function CommunityEntry({ disabled, onCreate, onJoin }: { disabled: boolean; onCreate: () => void; onJoin: () => void }) {
  const { colors, styles, isDark } = useTheme();
  const { height } = useWindowDimensions();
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
    </View>
    <View style={{ gap: 16, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 16 }}>
      <Copy small>Placement changes stock by up to +30% or −10%. Leaving an active round costs 10%. One community at a time.</Copy>
      <CompetitiveDevTools />
    </View>
  </View>;
}

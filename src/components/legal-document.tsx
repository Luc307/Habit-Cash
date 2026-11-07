import { Link } from 'expo-router';
import { View } from 'react-native';
import { Copy, Heading, Screen, useTheme } from './ui';

export const supportEmail = 'kleinluc09@gmail.com';

export function SupportLink({ subject = '2027 Tracker support' }: { subject?: string }) {
  const { colors } = useTheme();
  return <Link href={`mailto:${supportEmail}?subject=${encodeURIComponent(subject)}`} style={{ color: colors.text, textDecorationLine: 'underline', minHeight: 48, paddingVertical: 14 }}>{supportEmail}</Link>;
}

export function LegalDocument({ title, sections, children }: { title: string; sections: { title: string; text: string }[]; children?: React.ReactNode }) {
  return <Screen title={title} back showAccount={false}>
    <Copy small>2027 Tracker · Luc Klein · Updated November 5, 2026</Copy>
    {sections.map(section => <View key={section.title} style={{ gap: 10, marginTop: 16 }}><Heading>{section.title}</Heading><Copy>{section.text}</Copy></View>)}
    {children}
  </Screen>;
}

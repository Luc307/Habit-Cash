import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { calendarWeeks, shiftMonth } from '../domain/calendar';
import { GlassSurface } from './glass-surface';
import { Button, Icon, useTheme } from './ui';

const formatDate = (date: string, options: Intl.DateTimeFormatOptions) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });

export function DatePicker({ value, today, onChange }: { value: string; today: string; onChange: (date: string) => void }) {
  const { colors, styles } = useTheme();
  const [month, setMonth] = useState(`${(value || today).slice(0, 7)}-01`);
  const [open, setOpen] = useState(!value);
  const select = (date: string) => { onChange(date); setMonth(`${date.slice(0, 7)}-01`); setOpen(false); };
  return <View style={{ gap: 12 }}>
    <Text style={styles.subheading}>Date</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={value ? `Change date: ${formatDate(value, { dateStyle: 'full' })}` : 'Choose a date'} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', opacity: pressed ? .76 : 1 })}>
      <GlassSurface interactive selected={open} style={{ position: 'absolute', inset: 0 }} />
      <Text style={styles.text}>{value ? formatDate(value, { dateStyle: 'long' }) : 'No date · choose a day'}</Text><View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}><Icon name="Chevron" /></View>
    </Pressable>
    {open && <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Button label="Previous month" disabled={month <= '0001-01-01'} onPress={() => setMonth(shiftMonth(month, -1))} style={{ width: 48, minHeight: 48, paddingHorizontal: 0, alignItems: 'center' }}><View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="Chevron" /></View></Button>
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.text, { flex: 1, textAlign: 'center', fontWeight: '600' }]}>{formatDate(month, { month: 'long', year: 'numeric' })}</Text>
        <Button label="Next month" disabled={month >= '9999-12-01'} onPress={() => setMonth(shiftMonth(month, 1))} style={{ width: 48, minHeight: 48, paddingHorizontal: 0, alignItems: 'center' }}><Icon name="Chevron" /></Button>
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <Text key={day} style={[styles.small, { flex: 1, textAlign: 'center', paddingVertical: 8 }]}>{day}</Text>)}</View>
      {calendarWeeks(month).map(week => <View key={week[0]} style={{ flexDirection: 'row', gap: 4, marginBottom: 4 }}>{week.map(date => {
        const selected = date === value, current = date === today, outside = date.slice(0, 7) !== month.slice(0, 7);
        return <Pressable key={date} accessibilityRole="button" accessibilityLabel={`${formatDate(date, { dateStyle: 'full' })}${current ? ', today' : ''}`} accessibilityState={{ selected }} aria-pressed={selected} onPress={() => select(date)} style={({ pressed }) => ({ flex: 1, minHeight: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center', opacity: pressed ? .65 : 1 })}>
          {(selected || current) && <GlassSurface interactive selected={selected} style={{ position: 'absolute', inset: 0 }} />}
          <Text style={{ fontSize: 16, fontWeight: selected || current ? '700' : '400', color: outside ? colors.secondary : colors.text }}>{Number(date.slice(8))}</Text></Pressable>;
      })}</View>)}
      <View style={styles.row}><Button quiet onPress={() => select(today)}>Today</Button><Button quiet onPress={() => { onChange(''); setOpen(false); }}>No date</Button></View>
    </View>}
  </View>;
}

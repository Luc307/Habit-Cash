import { View } from 'react-native';
import { Button, useTheme } from './ui';

export function EditorActions({ busy, saveDisabled, saveLabel, onSave, onDelete }: {
  busy: boolean;
  saveDisabled?: boolean;
  saveLabel: string;
  onSave: () => void;
  onDelete?: () => void;
}) {
  const { colors } = useTheme();
  const button = { flex: 1, alignItems: 'center' as const };
  return <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 12 }}>
    <Button style={button} disabled={busy || saveDisabled} onPress={onSave}>{saveLabel}</Button>
    {onDelete && <Button textColor={colors.danger}
      style={{ ...button, backgroundColor: colors.dangerSurface, borderColor: colors.divider }}
      disabled={busy} onPress={onDelete}>Delete</Button>}
  </View>;
}

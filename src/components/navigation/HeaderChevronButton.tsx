import { Pressable, StyleSheet, Text } from 'react-native';

export function HeaderChevronButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityLabel="戻る" onPress={onPress} style={styles.button}>
      <Text style={styles.chevron}>＜</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  chevron: {
    color: '#0f172a',
    fontSize: 24,
    fontWeight: '700',
  },
});

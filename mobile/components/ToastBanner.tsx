import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';

export function ToastBanner() {
  const { toast, colors } = useApp();
  const insets = useSafeAreaInsets();
  if (!toast) return null;

  const bg =
    toast.tone === 'error'
      ? colors.danger
      : toast.tone === 'success'
        ? colors.inverseBg
        : colors.surface;
  const fg =
    toast.tone === 'error'
      ? '#FFFFFF'
      : toast.tone === 'success'
        ? colors.inverseText
        : colors.text;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.wrapper,
        { top: Math.max(insets.top + 10, 20) },
      ]}
    >
      <View
        style={[
          styles.card,
          { backgroundColor: bg, borderColor: colors.border, borderWidth: toast.tone === 'info' ? 1 : 0 },
        ]}
      >
        <Text style={[styles.text, { color: fg }]}>{toast.text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 99,
    alignItems: 'center',
  },
  card: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    maxWidth: 380,
    width: '100%',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  text: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});

import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';

/**
 * Alttan açılan pencerelerin zemini: içeriği klavyenin üstünde tutar.
 * İçindeki pencerede `flexShrink: 1` olmalı, yoksa uzun form ekranın üstünden taşar.
 */
export function KeyboardSheet({ children }: { children: ReactNode }) {
  const { colors } = useApp();
  const insets = useSafeAreaInsets();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[styles.backdrop, { backgroundColor: colors.overlay, paddingTop: insets.top }]}
    >
      <Pressable accessible={false} onPress={Keyboard.dismiss} style={StyleSheet.absoluteFill} />
      {children}
      {keyboardOpen ? (
        // Rakam klavyesinde kapatma tuşu yok; bu düğme her klavyede çalışır.
        <View style={[styles.bar, { backgroundColor: colors.surfaceAlt, borderTopColor: colors.border }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Klavyeyi kapat"
            onPress={Keyboard.dismiss}
            style={styles.doneBtn}
          >
            <Text style={{ fontSize: 16, fontWeight: '600', color: colors.accent }}>Bitti</Text>
          </Pressable>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  bar: { flexDirection: 'row', justifyContent: 'flex-end', borderTopWidth: StyleSheet.hairlineWidth },
  doneBtn: { minHeight: 44, paddingHorizontal: 20, justifyContent: 'center' },
});

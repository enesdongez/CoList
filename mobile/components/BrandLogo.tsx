import { Image, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../context/AppContext';

export function BrandLogo() {
  const { colors } = useApp();
  return (
    <View style={styles.row} accessible accessibilityRole="image" accessibilityLabel="CoList">
      <Image source={require('../assets/logo-mark.png')} style={styles.mark} resizeMode="contain" />
      <Text style={[styles.name, { color: colors.text }]}>CoList</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  mark: { width: 66, height: 48 },
  name: { fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
});

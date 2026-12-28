import { Text } from 'react-native';
import { openBrowserAsync } from 'expo-web-browser';
import { useApp } from '../context/AppContext';
import { RULES_URL } from '../lib/constants';

/** Apple ve Google ile girenler kayıt ekranını görmez; bu yüzden profil tamamlama ekranında da durur. */
export function CommunityRulesNote() {
  const { colors } = useApp();
  return (
    <Text style={{ fontSize: 12, lineHeight: 18, color: colors.textSubtle, marginTop: 14, textAlign: 'center' }}>
      Devam ederek{' '}
      <Text
        accessibilityRole="link"
        onPress={() => void openBrowserAsync(RULES_URL)}
        style={{ fontWeight: '600', color: colors.accent }}
      >
        Topluluk Kuralları
      </Text>
      {'’nı kabul edersiniz. Hakaret, taciz ve uygunsuz içeriğe izin verilmez.'}
    </Text>
  );
}

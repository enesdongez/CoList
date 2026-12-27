import * as AppleAuthentication from 'expo-apple-authentication';
import { useApp } from '../context/AppContext';
import { isAppleSignInSupported, signInWithApple } from '../lib/appleAuth';
import { getFriendlyErrorMessage } from '../lib/firestoreError';

interface Props {
  busy: boolean;
  setBusy: (busy: boolean) => void;
  setError: (message: string) => void;
}

export function AppleSignInButton({ busy, setBusy, setError }: Props) {
  const { isDark, setPendingSignupData } = useApp();
  if (!isAppleSignInSupported) return null;

  const handlePress = async () => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await signInWithApple((fullName) => setPendingSignupData({ username: '', fullName }));
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={
        isDark
          ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
          : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
      }
      cornerRadius={12}
      style={{ height: 48, marginBottom: 10 }}
      onPress={() => void handlePress()}
    />
  );
}

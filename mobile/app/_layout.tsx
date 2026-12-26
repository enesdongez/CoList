import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Slot, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useApp } from '../context/AppContext';
import { ToastBanner } from '../components/ToastBanner';

function RootNavigator() {
  const { authReady, firebaseUser, emailVerified, profile, profileChecked, isDark, colors } = useApp();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!authReady) return;
    if (firebaseUser && !profileChecked) return;

    const inAuthGroup = segments[0] === '(auth)';
    const authScreen = segments[1];

    if (!firebaseUser) {
      if (!inAuthGroup || (authScreen !== 'login' && authScreen !== 'register')) {
        router.replace('/(auth)/login');
      }
      return;
    }

    if (!emailVerified) {
      if (authScreen !== 'verify-email') {
        router.replace('/(auth)/verify-email');
      }
      return;
    }

    if (!profile) {
      if (authScreen !== 'onboarding') {
        router.replace('/(auth)/onboarding');
      }
      return;
    }

    if (inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [authReady, firebaseUser, emailVerified, profile, profileChecked, segments, router]);

  if (!authReady || (firebaseUser && !profileChecked)) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.canvas,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Slot />
      <ToastBanner />
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}

import { Stack } from 'expo-router';
import { useApp } from '../../context/AppContext';

export default function AuthLayout() {
  const { colors } = useApp();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.canvas },
      }}
    />
  );
}

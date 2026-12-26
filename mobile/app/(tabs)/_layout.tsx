import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, ListChecks, Plus, User as UserIcon, Users, Wallet } from 'lucide-react-native';
import { useApp } from '../../context/AppContext';
import { CreateListModal } from '../../components/CreateListModal';
import { QuickAddModal } from '../../components/QuickAddModal';

export default function TabsLayout() {
  const { colors, pendingInvites, activeGroupId } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [createListOpen, setCreateListOpen] = useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textSubtle,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopWidth: StyleSheet.hairlineWidth,
            height: 64 + insets.bottom,
            paddingBottom: 8 + insets.bottom,
            paddingTop: 6,
          },
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Özet',
            tabBarIcon: ({ color, size }) => <Home size={size - 2} color={color} />,
          }}
        />
        <Tabs.Screen
          name="lists"
          options={{
            title: 'Listeler',
            tabBarIcon: ({ color, size }) => <ListChecks size={size - 2} color={color} />,
          }}
        />
        <Tabs.Screen
          name="expenses"
          options={{
            title: 'Harcama',
            tabBarIcon: ({ color, size }) => <Wallet size={size - 2} color={color} />,
          }}
        />
        <Tabs.Screen
          name="family"
          options={{
            title: 'Ailem',
            tabBarBadge: pendingInvites.length > 0 ? pendingInvites.length : undefined,
            tabBarIcon: ({ color, size }) => <Users size={size - 2} color={color} />,
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profil',
            tabBarIcon: ({ color, size }) => <UserIcon size={size - 2} color={color} />,
          }}
        />
      </Tabs>

      {activeGroupId ? (
        <Pressable
          onPress={() => setQuickAddOpen(true)}
          accessibilityLabel="Hızlı ekle"
          style={[styles.fab, { backgroundColor: colors.accent, bottom: 78 + insets.bottom }]}
        >
          <Plus size={26} color={colors.accentText} />
        </Pressable>
      ) : null}

      <QuickAddModal
        visible={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onCreateList={() => {
          setQuickAddOpen(false);
          setCreateListOpen(true);
        }}
      />
      <CreateListModal
        visible={createListOpen}
        onClose={() => setCreateListOpen(false)}
        onCreated={(listId) => router.push({ pathname: '/(tabs)/lists', params: { listId } })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 18,
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});

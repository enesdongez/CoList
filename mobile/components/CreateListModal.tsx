import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { createSharedList } from '../lib/api';
import { LIMITS, LIST_ICON_OPTIONS, LIST_TYPES } from '../lib/constants';
import { getFriendlyErrorMessage } from '../lib/firestoreError';
import type { ListType } from '../types/models';
import { ListIcon } from './ListIcon';

export function CreateListModal({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: (listId: string) => void;
}) {
  const { activeGroupId, profile, colors, showToast } = useApp();
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ListType>('custom');
  // Kullanıcı ikon seçene kadar türün varsayılan ikonu gösterilir.
  const [pickedIcon, setPickedIcon] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const icon = pickedIcon ?? LIST_TYPES[type].defaultIcon;
  const disabled = busy || !title.trim();

  useEffect(() => {
    if (!visible) return;
    setTitle('');
    setType('custom');
    setPickedIcon(null);
    setError('');
  }, [visible]);

  const handleCreate = async () => {
    if (!activeGroupId || !profile || disabled) return;
    setBusy(true);
    setError('');
    try {
      const id = await createSharedList(activeGroupId, profile.uid, { title, type, icon });
      showToast('Liste oluşturuldu. Şimdi madde ekleyebilirsiniz.', 'success');
      onClose();
      onCreated(id);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView behavior="padding" style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border, paddingBottom: 20 + insets.bottom },
          ]}
        >
          <View style={styles.header}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>Yeni Liste</Text>
            <Pressable onPress={onClose} accessibilityLabel="Kapat" style={styles.closeBtn}>
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
            <Text style={[styles.label, { color: colors.textMuted, marginTop: 0 }]}>Liste adı</Text>
            <View style={styles.nameRow}>
              <View style={[styles.preview, { backgroundColor: colors.accentSoft }]}>
                <ListIcon name={icon} color={colors.accent} size={22} />
              </View>
              <TextInput
                value={title}
                onChangeText={setTitle}
                maxLength={LIMITS.listTitleMax}
                placeholder="Örn: Alınacaklar"
                placeholderTextColor={colors.textSubtle}
                style={[styles.input, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
              />
            </View>

            <Text style={[styles.label, { color: colors.textMuted }]}>İkon seçin</Text>
            <View style={styles.iconGrid}>
              {LIST_ICON_OPTIONS.map((ic) => {
                const active = icon === ic;
                return (
                  <Pressable
                    key={ic}
                    onPress={() => setPickedIcon(ic)}
                    accessibilityLabel={`İkon ${ic}`}
                    accessibilityState={{ selected: active }}
                    style={[
                      styles.iconOption,
                      {
                        backgroundColor: active ? colors.accentSoft : colors.canvas,
                        borderColor: active ? colors.accent : colors.border,
                      },
                    ]}
                  >
                    <ListIcon name={ic} color={active ? colors.accent : colors.textMuted} size={20} />
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.label, { color: colors.textMuted }]}>Liste türü</Text>
            <View style={styles.typeRow}>
              {Object.values(LIST_TYPES).map((lt) => {
                const active = type === lt.type;
                return (
                  <Pressable
                    key={lt.type}
                    onPress={() => setType(lt.type)}
                    style={[
                      styles.typeChip,
                      {
                        backgroundColor: active ? colors.inverseBg : colors.canvas,
                        borderColor: active ? colors.inverseBg : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: active ? colors.inverseText : colors.textMuted }}>
                      {lt.shortLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {type === 'shopping' ? (
              <Text style={{ fontSize: 12, color: colors.textSubtle, marginTop: 8 }}>
                Madde tamamlanınca harcama tutarı sorulur.
              </Text>
            ) : null}
          </ScrollView>

          {error ? (
            <Text style={[styles.error, { backgroundColor: colors.dangerSoft, color: colors.danger }]}>{error}</Text>
          ) : null}

          <Pressable
            disabled={disabled}
            onPress={handleCreate}
            style={[styles.createBtn, { backgroundColor: colors.accent, opacity: disabled ? 0.6 : 1 }]}
          >
            {busy ? (
              <ActivityIndicator color={colors.accentText} size="small" />
            ) : (
              <Text style={{ fontSize: 15, fontWeight: '600', color: colors.accentText }}>Listeyi Oluştur</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '92%', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, fontWeight: '600', marginTop: 16, marginBottom: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  preview: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 46, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 15 },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconOption: { width: '14.5%', height: 50, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  error: { fontSize: 13, marginTop: 14, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 },
  createBtn: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
});

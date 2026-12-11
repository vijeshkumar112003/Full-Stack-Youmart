import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '@/lib/router';
import { useAddresses } from '@/stores/address';
import { useSession } from '@/stores/session';
import { useT } from '@/stores/locale';
import { AddressPickerSheet, addressLine } from '@/components/AddressPickerSheet';
import { colors, font, space } from '@/theme';

/**
 * "Delivery address" on the Me screen: the address orders go to now, with Change (pick another
 * saved address in the sheet) and Manage (the address book: add, edit, delete). Uses the shared
 * address store, so the home "Deliver to" bar updates at once.
 */
export function AccountAddressCard() {
  const router = useRouter();
  const authed = useSession().status === 'authenticated';
  const { addresses, selected, select } = useAddresses();
  const [open, setOpen] = useState(false);
  const t = useT();
  if (!authed || addresses === null) return null;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.icon}>
          <Ionicons name="location" size={18} color="#0f766e" />
        </View>
        <Text style={styles.title}>{t('Delivery address')}</Text>
        <Pressable
          style={({ pressed }) => [styles.manage, pressed && { opacity: 0.8 }]}
          onPress={() => router.push('/addresses')}
          accessibilityLabel="Manage addresses"
        >
          <Ionicons name="settings-outline" size={13} color={colors.brand.DEFAULT} />
          <Text style={styles.manageText}>{t('Manage')}</Text>
        </Pressable>
      </View>

      {selected ? (
        <View style={styles.current}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>
              {selected.fullName}
            </Text>
            <Text style={styles.line} numberOfLines={2}>
              {addressLine(selected)}
            </Text>
          </View>
          {addresses.length > 1 ? (
            <Pressable
              style={({ pressed }) => [styles.change, pressed && { opacity: 0.85 }]}
              onPress={() => setOpen(true)}
              accessibilityLabel="Change delivery address"
            >
              <Text style={styles.changeText}>{t('Change')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <Pressable style={styles.add} onPress={() => router.push('/addresses')}>
          <Ionicons name="add" size={16} color={colors.brand.DEFAULT} />
          <Text style={styles.addText}>{t('Add a delivery address')}</Text>
        </Pressable>
      )}

      <AddressPickerSheet
        visible={open}
        title="Deliver to"
        addresses={addresses}
        selectedId={selected?.id ?? null}
        onPick={(id) => {
          setOpen(false);
          void select(id);
        }}
        onAdd={() => {
          setOpen(false);
          router.push('/addresses/form');
        }}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: space.lg,
    marginTop: space.md,
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.brandPopup.border,
    padding: space.md,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#e6f7f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, fontFamily: font.uiBold, fontSize: 15, color: colors.heading },
  manage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.brandPopup.border,
    backgroundColor: colors.brandPopup.bg,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  manageText: { fontFamily: font.uiBold, fontSize: 12.5, color: colors.brand.DEFAULT },
  current: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 12,
    backgroundColor: '#f6f9fe',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  name: { fontFamily: font.uiSemibold, fontSize: 14, color: colors.heading },
  line: { fontFamily: font.body, fontSize: 12.5, lineHeight: 17, color: colors.text.muted },
  change: {
    borderRadius: 10,
    backgroundColor: colors.brand.DEFAULT,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  changeText: { fontFamily: font.uiBold, fontSize: 12.5, color: colors.white },
  add: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.brand.DEFAULT,
    paddingVertical: 10,
  },
  addText: { fontFamily: font.uiSemibold, fontSize: 13.5, color: colors.brand.DEFAULT },
});

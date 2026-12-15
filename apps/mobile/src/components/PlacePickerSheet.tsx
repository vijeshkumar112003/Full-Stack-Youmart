import { useEffect, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { searchPlaces } from '@youmart/shared-client';
import { useKeyboardHeight } from '@/lib/keyboard';
import { colors, font, space } from '@/theme';

/** Searchable list sheet for the address form's State / City. `allowCustom` lets the shopper
 *  use what they typed when their town isn't listed. */
export function PlacePickerSheet({
  visible,
  title,
  options,
  value,
  allowCustom,
  onClose,
  onPick,
}: {
  visible: boolean;
  title: string;
  options: readonly string[];
  value: string;
  allowCustom?: boolean;
  onClose: () => void;
  onPick: (value: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (visible) setQuery('');
  }, [visible]);

  const results = useMemo(() => searchPlaces(options, query), [options, query]);
  const typed = query.trim();
  const showCustom =
    allowCustom &&
    typed.length >= 2 &&
    !results.some((r) => r.toLowerCase() === typed.toLowerCase());

  const pick = (v: string) => {
    onPick(v);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          { paddingBottom: (keyboard || insets.bottom) + space.sm, marginTop: insets.top + 40 },
        ]}
      >
        <View style={styles.grabber} />
        <View style={styles.head}>
          <Text style={styles.title}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close">
            <Ionicons name="close" size={22} color={colors.text.strong} />
          </Pressable>
        </View>
        <View style={styles.search}>
          <Ionicons name="search" size={18} color={colors.text.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={`Search ${title.toLowerCase()}`}
            placeholderTextColor={colors.text.muted}
            style={styles.searchInput}
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={() => {
              if (results.length > 0 && results[0]) pick(results[0]);
              else if (showCustom) pick(typed);
            }}
            selectionColor={colors.brand.DEFAULT}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={18} color={colors.text.muted} />
            </Pressable>
          ) : null}
        </View>
        <FlatList
          data={results}
          keyExtractor={(item) => item}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={20}
          ListFooterComponent={
            showCustom ? (
              <Pressable style={styles.row} onPress={() => pick(typed)}>
                <Ionicons name="add-circle-outline" size={18} color={colors.brand.DEFAULT} />
                <Text style={[styles.rowText, styles.custom]}>Use “{typed}”</Text>
              </Pressable>
            ) : undefined
          }
          ListEmptyComponent={
            showCustom ? undefined : <Text style={styles.empty}>No match for “{typed}”</Text>
          }
          renderItem={({ item }) => {
            const on = item === value;
            return (
              <Pressable
                style={({ pressed }) => [
                  styles.row,
                  on && styles.rowOn,
                  pressed && styles.rowPressed,
                ]}
                onPress={() => pick(item)}
              >
                <Text style={[styles.rowText, on && styles.rowTextOn]}>{item}</Text>
                {on ? <Ionicons name="checkmark" size={18} color={colors.brand.DEFAULT} /> : null}
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15,23,42,0.45)' },
  sheet: {
    flex: 1,
    backgroundColor: colors.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: space.lg,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.card.border,
    marginTop: 8,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: space.md,
  },
  title: { fontFamily: font.uiBold, fontSize: 17, color: colors.heading },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.brand.DEFAULT,
    backgroundColor: '#f7fbff',
    paddingHorizontal: 12,
    marginBottom: space.sm,
  },
  searchInput: {
    flex: 1,
    fontFamily: font.uiMedium,
    fontSize: 15,
    color: colors.text.strong,
    paddingVertical: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  rowOn: { backgroundColor: colors.brandPopup.bg },
  rowPressed: { backgroundColor: colors.page },
  rowText: { flex: 1, fontFamily: font.uiMedium, fontSize: 15, color: colors.text.strong },
  rowTextOn: { fontFamily: font.uiBold, color: colors.brand.DEFAULT },
  custom: { color: colors.brand.DEFAULT, fontFamily: font.uiSemibold },
  empty: {
    fontFamily: font.body,
    fontSize: 14,
    color: colors.text.muted,
    textAlign: 'center',
    marginTop: space.lg,
  },
});

import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_LANGUAGES, COUNTRIES } from '@youmart/shared-client';
import { setAppCountry, setAppLanguage, useLocale, useT } from '@/stores/locale';
import { colors, font, space } from '@/theme';

/** English shows the UK flag, the Indian languages the Indian flag (as on the website). */
const languageFlag = (code: string) => (code === 'en' ? '🇬🇧' : '🇮🇳');

/** The language + country sheet (flags, radio choice). Country: India now, others "Coming soon". */
export function LocaleSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { language, country } = useLocale();
  const t = useT();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + space.md }]}>
        <View style={styles.grabber} />
        <View style={styles.head}>
          <Text style={styles.title}>{t('Language & country')}</Text>
          <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Close">
            <Ionicons name="close" size={22} color={colors.text.strong} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingBottom: space.sm }}>
          <Text style={styles.label}>{t('Language')}</Text>
          <View style={styles.langGrid} accessibilityRole="radiogroup">
            {APP_LANGUAGES.map((l) => {
              const on = l.code === language;
              return (
                <Pressable
                  key={l.code}
                  style={[styles.lang, on && styles.on]}
                  onPress={() => setAppLanguage(l.code)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={l.label}
                >
                  <Text style={styles.flag}>{languageFlag(l.code)}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.langName, on && styles.onText]}>{l.native}</Text>
                    {l.code !== 'en' ? <Text style={styles.langSub}>{l.label}</Text> : null}
                  </View>
                  <Ionicons
                    name={on ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={on ? colors.brand.DEFAULT : colors.card.border}
                  />
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.label, { marginTop: space.lg }]}>{t('Country / region')}</Text>
          <View style={{ gap: 6 }} accessibilityRole="radiogroup">
            {COUNTRIES.map((c) => {
              const on = c.code === country;
              return (
                <Pressable
                  key={c.code}
                  disabled={!c.available}
                  style={[styles.country, on && styles.on, !c.available && { opacity: 0.55 }]}
                  onPress={() => setAppCountry(c.code)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on, disabled: !c.available }}
                >
                  <Text style={styles.flag}>{c.flag}</Text>
                  <Text style={styles.countryName}>{c.name}</Text>
                  {c.available ? (
                    <>
                      <Text style={styles.currency}>{c.currency}</Text>
                      <Ionicons
                        name={on ? 'radio-button-on' : 'radio-button-off'}
                        size={20}
                        color={on ? colors.brand.DEFAULT : colors.card.border}
                      />
                    </>
                  ) : (
                    <View style={styles.soon}>
                      <Text style={styles.soonText}>{t('Coming soon')}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.note}>
            {t('YouMart delivers across India. More countries are coming soon.')}
          </Text>
        </ScrollView>
      </View>
    </Modal>
  );
}

/** Home header pill: country flag + language code; opens the sheet. */
export function LocalePill() {
  const [open, setOpen] = useState(false);
  const { language, country } = useLocale();
  const flag = COUNTRIES.find((c) => c.code === country)?.flag ?? '🇮🇳';
  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.pill, pressed && { opacity: 0.85 }]}
        onPress={() => setOpen(true)}
        accessibilityLabel="Language and country"
      >
        <Text style={styles.pillFlag}>{flag}</Text>
        <Text style={styles.pillText}>{language.toUpperCase()}</Text>
        <Ionicons name="chevron-down" size={13} color={colors.brand.DEFAULT} />
      </Pressable>
      <LocaleSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** The "Language & country" row for the Me screen. */
export function LocaleRow() {
  const [open, setOpen] = useState(false);
  const { language, country } = useLocale();
  const t = useT();
  const lang = APP_LANGUAGES.find((l) => l.code === language) ?? APP_LANGUAGES[0];
  const c = COUNTRIES.find((x) => x.code === country) ?? COUNTRIES[0];
  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.row, pressed && { backgroundColor: '#f5f8ff' }]}
        onPress={() => setOpen(true)}
      >
        <View style={styles.rowIcon}>
          <Ionicons name="globe-outline" size={18} color={colors.brand.DEFAULT} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowLabel}>{t('Language & country')}</Text>
          <Text style={styles.rowSub}>
            {c.flag} {lang.native} · {c.name}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.text.chevron} />
      </Pressable>
      <LocaleSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    maxHeight: '85%',
    backgroundColor: colors.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.card.border,
    marginBottom: space.sm,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.md,
  },
  title: { fontFamily: font.uiBold, fontSize: 18, color: colors.heading },
  label: {
    fontFamily: font.uiBold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.text.muted,
    marginBottom: space.sm,
  },
  langGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  lang: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.card.border,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: colors.white,
  },
  on: { borderColor: colors.brand.DEFAULT, backgroundColor: '#f3f7fe' },
  onText: { color: colors.brand.DEFAULT },
  flag: { fontSize: 18 },
  langName: { fontFamily: font.uiSemibold, fontSize: 14, color: colors.heading },
  langSub: { fontFamily: font.body, fontSize: 11, color: colors.text.muted },
  country: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.card.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.white,
  },
  countryName: { flex: 1, fontFamily: font.uiSemibold, fontSize: 14, color: colors.heading },
  currency: { fontFamily: font.body, fontSize: 12, color: colors.text.muted },
  soon: { borderRadius: 6, backgroundColor: '#fff4e0', paddingHorizontal: 6, paddingVertical: 1 },
  soonText: { fontFamily: font.uiBold, fontSize: 10.5, color: '#b45309' },
  note: { marginTop: space.sm, fontFamily: font.body, fontSize: 12, color: colors.text.muted },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.brandPopup.border,
    backgroundColor: colors.brandPopup.bg,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  pillFlag: { fontSize: 14 },
  pillText: { fontFamily: font.uiBold, fontSize: 12.5, color: colors.brand.DEFAULT },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#e8f0fe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { fontFamily: font.uiMedium, fontSize: 15, color: colors.heading },
  rowSub: { fontFamily: font.body, fontSize: 12.5, color: colors.text.muted },
});

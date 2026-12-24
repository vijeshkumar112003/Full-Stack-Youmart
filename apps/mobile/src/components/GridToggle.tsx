import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { setGridColumns, useGridColumns, type GridColumns } from '@/stores/grid-view';
import { useT } from '@/stores/locale';
import { colors, font, space } from '@/theme';

/** A tiny grid icon: `n` x `n` squares. */
function GridIcon({ n, color }: { n: 2 | 3; color: string }) {
  const cell = n === 2 ? 6 : 4;
  return (
    <View
      style={{ width: n * cell + (n - 1) * 1.5, flexDirection: 'row', flexWrap: 'wrap', gap: 1.5 }}
    >
      {Array.from({ length: n * n }, (_, i) => (
        <View
          key={i}
          style={{ width: cell, height: cell, borderRadius: 1, backgroundColor: color }}
        />
      ))}
    </View>
  );
}

/** The 2×2 / 3×3 switch above product grids (and in Me -> View settings). `compact` = as low as
 * the small buttons it shares a row with. */
export function GridToggle({
  withLabels = false,
  compact = false,
}: {
  withLabels?: boolean;
  compact?: boolean;
}) {
  const cols = useGridColumns();
  return (
    <View
      style={styles.toggle}
      accessibilityRole="radiogroup"
      accessibilityLabel="Products per row"
    >
      {([2, 3] as GridColumns[]).map((n) => {
        const on = cols === n;
        return (
          <Pressable
            key={n}
            style={[styles.btn, compact && styles.btnCompact, on && styles.btnOn]}
            onPress={() => setGridColumns(n)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${n} by ${n} grid`}
            hitSlop={4}
          >
            <GridIcon n={n} color={on ? colors.white : colors.text.muted} />
            {withLabels ? (
              <Text style={[styles.label, on && { color: colors.white }]}>{`${n}×${n}`}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** The row above a product grid: just the switch, on the right. */
export function GridToggleBar() {
  return (
    <View style={styles.bar}>
      <GridToggle />
    </View>
  );
}

/** Me -> "View settings": which grid product pages use. */
export function GridViewSetting() {
  const t = useT();
  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <Ionicons name="grid-outline" size={18} color={colors.brand.DEFAULT} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{t('Product grid')}</Text>
        <Text style={styles.rowSub}>{t('Products per row on product pages')}</Text>
      </View>
      <GridToggle withLabels />
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: {
    flexDirection: 'row',
    gap: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.brandPopup.border,
    backgroundColor: colors.white,
    padding: 3,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 28,
    paddingHorizontal: 8,
    borderRadius: 8,
    justifyContent: 'center',
  },
  btnCompact: { height: 22 },
  btnOn: { backgroundColor: colors.brand.DEFAULT },
  label: { fontFamily: font.uiBold, fontSize: 12.5, color: colors.text.muted },
  bar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: space.lg,
    paddingVertical: 6,
  },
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
  rowSub: { fontFamily: font.body, fontSize: 12, color: colors.text.muted },
});

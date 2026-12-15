import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useRouter } from '@/lib/router';
import { colors, font } from '@/theme';

/**
 * The "Ask" item of the bottom bar (both the tab bar and GlobalTabBar): opens Ask - YouMart AI and
 * YouFind Bot. It looks like the other tabs: grey, and brand blue only while Ask is open.
 */
export function AiNavButton() {
  const router = useRouter();
  const pathname = usePathname();
  const on = pathname === '/ask' || pathname.startsWith('/ask/') || pathname === '/ai';
  const color = on ? colors.brand.DEFAULT : colors.nav.inactiveIcon;

  return (
    <Pressable
      style={styles.item}
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      accessibilityLabel="Ask - Yumo and YouFind Bot"
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        if (!on) router.push('/ask');
      }}
    >
      <View style={styles.icon}>
        <Ionicons name={on ? 'chatbubbles' : 'chatbubbles-outline'} size={23} color={color} />
      </View>
      <Text style={[styles.label, { color }]}>Ask</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Same layout as the other bar items: icon, then the label, centred.
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, paddingTop: 4 },
  icon: { height: 24, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: font.uiBold, fontSize: 11 },
});

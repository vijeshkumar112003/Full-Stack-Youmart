import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { ApiError, formatMoney } from '@youmart/shared-client';
import { useRouter } from '@/lib/router';
import { api } from '@/lib/api';
import {
  parseRazorpayMessage,
  razorpayCheckoutHtml,
  razorpayPrefill,
  type RazorpaySuccess,
} from '@/lib/razorpay';
import { useSession } from '@/stores/session';
import { colors, font, radii, space } from '@/theme';

type Phase = 'starting' | 'paying' | 'verifying' | 'done' | 'failed';

/**
 * Pay for an approved ad by UPI / card / net banking (Razorpay) - ads are never paid from the
 * wallet, which is only for orders. The payment is confirmed straight away; Razorpay's webhook is
 * the backup if the app is closed.
 */
export default function PayForAdScreen() {
  const router = useRouter();
  const { adId } = useLocalSearchParams<{ adId: string }>();
  const session = useSession();
  const user = session.status === 'authenticated' ? session.user : null;
  const [phase, setPhase] = useState<Phase>('starting');
  const [html, setHtml] = useState<string | null>(null);
  const [amount, setAmount] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const confirming = useRef(false);

  const start = useCallback(async () => {
    if (!adId) return;
    setPhase('starting');
    setMessage(null);
    try {
      const checkout = await api.ads.checkout(adId);
      setAmount(checkout.ad.amount);
      setHtml(
        razorpayCheckoutHtml({
          keyId: checkout.razorpayKeyId,
          razorpayOrderId: checkout.razorpayOrderId,
          amount: checkout.amountPaise,
          currency: checkout.currency,
          description: checkout.description,
          prefill: user ? razorpayPrefill(user) : undefined,
        }),
      );
      setPhase('paying');
    } catch (err) {
      setMessage(
        err instanceof ApiError ? err.message : 'Could not start the payment. Please try again.',
      );
      setPhase('failed');
    }
  }, [adId, user]);

  useEffect(() => {
    void start();
    // Only once when the screen opens (start is re-created as the session loads).
  }, [adId]);

  const confirm = async (proof: RazorpaySuccess | null) => {
    if (!adId || confirming.current) return;
    confirming.current = true;
    setPhase('verifying');
    if (proof) await api.payments.verify(proof).catch(() => null);
    for (let i = 0; i < 12; i += 1) {
      try {
        await api.ads.pay(adId);
        confirming.current = false;
        setPhase('done');
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
    confirming.current = false;
    setMessage(
      'Your payment is still being confirmed. The ad will show as booked within a few minutes - you won’t be charged twice.',
    );
    setPhase('failed');
  };

  const onMessage = (e: WebViewMessageEvent) => {
    const msg = parseRazorpayMessage(e.nativeEvent.data);
    if (msg?.type === 'success') void confirm(msg.payment);
    else if (msg?.type === 'failed') {
      setMessage('The payment failed. Nothing was charged.');
      setPhase('failed');
    } else if (msg?.type === 'dismiss') {
      setMessage('Payment cancelled. Nothing was charged.');
      setPhase('failed');
    }
  };

  if (phase === 'paying' && html) {
    return (
      <WebView
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://checkout.razorpay.com' }}
        onMessage={onMessage}
        javaScriptEnabled
        startInLoadingState
        style={styles.screen}
      />
    );
  }

  return (
    <View style={styles.center}>
      {phase === 'starting' || phase === 'verifying' ? (
        <>
          <ActivityIndicator size="large" color={colors.brand.DEFAULT} />
          <Text style={styles.msg}>
            {phase === 'starting' ? 'Opening secure payment…' : 'Confirming your payment…'}
          </Text>
        </>
      ) : phase === 'done' ? (
        <>
          <Ionicons name="checkmark-circle" size={64} color={colors.feature.guarantee} />
          <Text style={styles.msg}>
            {amount ? `${formatMoney(amount)} paid. ` : ''}Your ad is booked!
          </Text>
          <Pressable style={styles.btn} onPress={() => router.back()}>
            <Text style={styles.btnText}>Back to my ads</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Ionicons name="alert-circle-outline" size={56} color={colors.cart.danger} />
          <Text style={styles.msg}>{message}</Text>
          <Pressable style={styles.btn} onPress={() => void start()}>
            <Text style={styles.btnText}>Try again</Text>
          </Pressable>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.link}>Back to my ads</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  center: {
    flex: 1,
    backgroundColor: colors.page,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.lg,
    padding: space.xl,
  },
  msg: {
    fontFamily: font.uiSemibold,
    fontSize: 16,
    color: colors.text.strong,
    textAlign: 'center',
  },
  btn: {
    backgroundColor: colors.brand.DEFAULT,
    borderRadius: radii.button,
    paddingHorizontal: 28,
    paddingVertical: 12,
  },
  btnText: { fontFamily: font.uiSemibold, fontSize: 15, color: colors.white },
  link: { fontFamily: font.uiSemibold, fontSize: 14, color: colors.brand.DEFAULT },
});

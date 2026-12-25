import { useCallback, useEffect, useRef, useState, type ComponentType, type Ref } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import WebView, { type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import type { LiveAd } from '@youmart/shared-client';
import { adUrl, openAdLink } from '@/lib/ads';
import { font } from '@/theme';

// Same typing workaround as components/BrandVideoPip.tsx.
const Web = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebView> }>;

/** How long each photo stays (a video plays again and again until closed). */
const PHOTO_MS = 5000;

const fullUrl = (m: string) => (m.startsWith('/') ? adUrl(m) : m);

/** The story's video: plays with sound, again and again until closed, and reports its progress to the app. */
function videoHtml(src: string, fit: 'cover' | 'contain'): string {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;padding:0;background:#000;overflow:hidden;height:100%}video{position:absolute;inset:0;width:100%;height:100%;object-fit:${fit}}</style></head>
<body><video id="v" src=${JSON.stringify(src)} autoplay loop playsinline webkit-playsinline></video>
<script>
var v=document.getElementById('v');
function send(m){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(m));}
v.addEventListener('timeupdate',function(){if(v.duration)send({p:v.currentTime/v.duration});});
v.play().catch(function(){v.muted=true;send({muted:true});v.play();});
function setPaused(p){p?v.pause():v.play();}
function setMuted(m){v.muted=m;}
</script></body></html>`;
}

/**
 * An ad opened like an Instagram story: full screen on black, a progress bar per photo, tap right /
 * left for next / previous, press and hold to pause, the brand + headline + Visit at the bottom.
 * A PORTRAIT photo / video fills the phone screen; a LANDSCAPE one fits the width (black above and
 * below).
 */
export function AdStory({
  ad,
  start = 0,
  visible,
  onClose,
}: {
  ad: LiveAd;
  start?: number;
  visible: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const count = ad.media.length;
  const [index, setIndex] = useState(start);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const web = useRef<WebView>(null);
  const held = useRef(false);
  const video = ad.kind === 'VIDEO';

  useEffect(() => {
    if (visible) {
      setIndex(Math.min(start, count - 1));
      setProgress(0);
      setPaused(false);
      setMuted(false);
    }
  }, [visible, start, count]);

  const next = useCallback(() => {
    setProgress(0);
    if (index + 1 >= count) onClose();
    else setIndex(index + 1);
  }, [index, count, onClose]);
  const prev = useCallback(() => {
    setProgress(0);
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  // Photos: fill the bar over PHOTO_MS, then move on (paused while held).
  useEffect(() => {
    if (!visible || video || paused) return;
    const step = 50;
    const t = setInterval(() => setProgress((p) => Math.min(1, p + step / PHOTO_MS)), step);
    return () => clearInterval(t);
  }, [visible, video, paused, index]);
  useEffect(() => {
    if (!video && progress >= 1) next();
  }, [progress, video, next]);

  // Video: pause / sound follow the controls.
  useEffect(() => {
    web.current?.injectJavaScript(`setPaused(${paused});true;`);
  }, [paused]);
  useEffect(() => {
    web.current?.injectJavaScript(`setMuted(${muted});true;`);
  }, [muted]);

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { p?: number; muted?: boolean };
      if (typeof m.p === 'number') setProgress(m.p);
      if (m.muted) setMuted(true);
    } catch {
      /* ignore */
    }
  };

  const media = ad.media[index] ?? '';
  const portraitMedia = (ad.layouts?.[index] ?? (video ? 'PORTRAIT' : 'LANDSCAPE')) === 'PORTRAIT';
  // Portrait fills a portrait screen; otherwise it fits (black bars), like a story.
  const fit: 'cover' | 'contain' = portraitMedia && height > width ? 'cover' : 'contain';

  return (
    <Modal
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
    >
      <StatusBar style="light" />
      <View style={styles.screen}>
        {video ? (
          <Web
            key={media}
            ref={web}
            source={{ html: videoHtml(fullUrl(media), fit), baseUrl: adUrl('/') }}
            originWhitelist={['*']}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
            scrollEnabled={false}
            bounces={false}
            pointerEvents="none"
            onMessage={onMessage}
            style={StyleSheet.absoluteFill}
          />
        ) : (
          <Image
            key={media}
            source={{ uri: fullUrl(media) }}
            style={StyleSheet.absoluteFill}
            contentFit={fit}
            transition={150}
          />
        )}

        {/* Tap left = previous, right = next; press and hold = pause. */}
        <View style={styles.taps}>
          {[prev, next].map((go, i) => (
            <Pressable
              key={i}
              style={{ flex: i === 0 ? 3 : 7 }}
              onLongPress={() => {
                held.current = true;
                setPaused(true);
              }}
              delayLongPress={220}
              onPressOut={() => {
                if (held.current) setPaused(false);
              }}
              onPressIn={() => {
                held.current = false;
              }}
              // A video plays on until it is closed with X.
              onPress={video ? undefined : go}
              accessibilityLabel={i === 0 ? 'Previous' : 'Next'}
            />
          ))}
        </View>

        {/* Top: progress bars + who it's from + sound + close. */}
        <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
          <View style={styles.bars}>
            {ad.media.map((m, i) => (
              <View key={`${m}-${i}`} style={styles.bar}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${i < index ? 100 : i === index ? Math.round(progress * 100) : 0}%` },
                  ]}
                />
              </View>
            ))}
          </View>
          <View style={styles.head}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{ad.advertiserName.slice(0, 1).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>
                {ad.advertiserName}
              </Text>
              {ad.house ? null : <Text style={styles.sponsored}>Sponsored</Text>}
            </View>
            {video ? (
              <Pressable
                style={styles.round}
                onPress={() => setMuted((m) => !m)}
                hitSlop={8}
                accessibilityLabel={muted ? 'Turn sound on' : 'Mute'}
              >
                <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={18} color="#fff" />
              </Pressable>
            ) : null}
            <Pressable
              style={styles.round}
              onPress={onClose}
              hitSlop={8}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={22} color="#fff" />
            </Pressable>
          </View>
        </View>

        {/* Bottom: headline, line, Visit. */}
        <View
          style={[styles.bottom, { paddingBottom: insets.bottom + 18 }]}
          pointerEvents="box-none"
        >
          <Text style={styles.headline}>{ad.headline}</Text>
          {ad.caption ? <Text style={styles.caption}>{ad.caption}</Text> : null}
          {ad.linkUrl ? (
            <Pressable
              style={({ pressed }) => [styles.visit, pressed && { opacity: 0.85 }]}
              onPress={() => openAdLink(ad)}
              accessibilityRole="link"
            >
              <Text style={styles.visitText}>Visit</Text>
              <Ionicons name="open-outline" size={16} color="#0f172a" />
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  taps: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' },
  top: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    paddingHorizontal: 12,
    paddingBottom: 24,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  bars: { flexDirection: 'row', gap: 4 },
  bar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.35)',
    overflow: 'hidden',
  },
  barFill: { height: '100%', backgroundColor: '#fff' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#ffd814',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: font.uiBold, fontSize: 15, color: '#0142aa' },
  name: { fontFamily: font.uiBold, fontSize: 14, color: '#fff' },
  sponsored: { fontFamily: font.body, fontSize: 11.5, color: 'rgba(255,255,255,0.75)' },
  round: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 40,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  headline: { fontFamily: font.uiBold, fontSize: 18, lineHeight: 23, color: '#fff' },
  caption: {
    marginTop: 4,
    fontFamily: font.body,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.85)',
  },
  visit: {
    marginTop: 12,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  visitText: { fontFamily: font.uiBold, fontSize: 15, color: '#0f172a' },
});

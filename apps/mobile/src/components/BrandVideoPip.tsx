import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type Ref,
} from 'react';
import { AppState, Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { adUrl, useLiveAds } from '@/lib/ads';
import { AdStory } from '@/components/AdStory';
import { font } from '@/theme';

// Same typing workaround as components/LeafletMap.tsx.
const Web = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebView> }>;

const W = 112;
const VIDEO_H = Math.round((W * 16) / 9);
/** A landscape video ad plays in a wide 16:9 window instead (the advertiser's choice). */
const WIDE_W = 210;
const WIDE_VIDEO_H = Math.round((WIDE_W * 9) / 16);
const BAND_H = 30;
const EDGE = 10;

/** The video in a plain HTML5 player: muted autoplay, inline, looping. The app then sets the sound
 *  the shopper chose; if the phone refuses to play with sound, it plays on muted and says so. */
function adVideoHtml(src: string): string {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;padding:0;background:#000;overflow:hidden;height:100%}video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}</style></head>
<body><video id="v" src=${JSON.stringify(src)} autoplay muted loop playsinline webkit-playsinline preload="auto"></video>
<script>
var v=document.getElementById('v');
function setMuted(m){v.muted=m;if(!m){v.volume=0.8;}v.play().catch(function(e){if(m||e.name!=='NotAllowedError')return;v.muted=true;window.ReactNativeWebView.postMessage('muted');keep();});}
function keep(){if(v.paused&&!document.hidden)v.play().catch(function(){});}
v.addEventListener('pause',keep);document.addEventListener('visibilitychange',keep);
keep();
</script></body></html>`;
}

/**
 * Home: the video running now in a small floating window (bottom corner), playing muted in a loop.
 * Drag it to either side; tap it to watch full screen, the speaker for sound, X to hide it until
 * the app is opened again. Stops while the home screen isn't showing.
 */
export function BrandVideoPip({ bottom = 14 }: { bottom?: number }) {
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="box-none"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setArea((cur) =>
          cur && cur.width === width && cur.height === height ? cur : { width, height },
        );
      }}
    >
      {area ? <Pip width={area.width} height={area.height} bottom={bottom} /> : null}
    </View>
  );
}

function Pip({ width, height, bottom }: { width: number; height: number; bottom: number }) {
  // A paid video ad while one is live, otherwise the default video set in the admin.
  const { video: ad } = useLiveAds();
  // Closing hides it only while the app stays open: it's back each time the app is opened or
  // brought back to the front.
  const [closed, setClosed] = useState(false);
  const [focused, setFocused] = useState(true);
  const [muted, setMuted] = useState(true);
  // A video ad opens full screen, like a story (with sound).
  const [story, setStory] = useState(false);
  const web = useRef<WebView>(null);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setClosed(false);
    });
    return () => sub.remove();
  }, []);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  // The window's shape: portrait (default) or wide for a landscape video ad.
  const wide = (ad?.layouts?.[0] ?? 'PORTRAIT') === 'LANDSCAPE';
  const cardW = wide ? WIDE_W : W;
  const videoH = wide ? WIDE_VIDEO_H : VIDEO_H;
  const H = videoH + BAND_H;

  // Where it rests: right edge at first; after a drag it snaps to the nearer side.
  const restX = width - cardW - EDGE;
  const restY = height - bottom - H;
  const pos = useRef(new Animated.ValueXY({ x: restX, y: restY })).current;
  const at = useRef({ x: restX, y: restY });
  const moved = useRef(false);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) + Math.abs(g.dy) > 6,
        onPanResponderGrant: () => {
          moved.current = true;
          pos.setOffset(at.current);
          pos.setValue({ x: 0, y: 0 });
        },
        onPanResponderMove: Animated.event([null, { dx: pos.x, dy: pos.y }], {
          useNativeDriver: false,
        }),
        onPanResponderRelease: (_e, g) => {
          pos.flattenOffset();
          const x = at.current.x + g.dx + cardW / 2 < width / 2 ? EDGE : width - cardW - EDGE;
          const y = Math.min(Math.max(at.current.y + g.dy, 90), height - bottom - H);
          at.current = { x, y };
          Animated.spring(pos, { toValue: { x, y }, useNativeDriver: false, friction: 7 }).start();
        },
      }),
    [pos, width, height, bottom, cardW, H],
  );

  // The ad (and so the window's size) can arrive after the first paint: keep it on screen.
  useEffect(() => {
    const x = Math.min(at.current.x, width - cardW - EDGE);
    const y = Math.min(at.current.y, height - bottom - H);
    if (x !== at.current.x || y !== at.current.y || !moved.current) {
      const next = moved.current ? { x, y } : { x: restX, y: restY };
      at.current = next;
      pos.setValue(next);
    }
  }, [cardW, H, width, height, bottom, restX, restY, pos]);

  if (!ad || closed) return null;

  const toggleSound = () => {
    void Haptics.selectionAsync().catch(() => undefined);
    const next = !muted;
    setMuted(next);
    web.current?.injectJavaScript(`setMuted(${next});true;`);
  };
  // Every new player (back on Home, another ad) starts muted: give it the sound the button shows.
  const applySound = () => web.current?.injectJavaScript(`setMuted(${muted});true;`);
  const onMessage = (e: WebViewMessageEvent) => {
    if (e.nativeEvent.data === 'muted') setMuted(true);
  };
  const close = () => setClosed(true);
  // Full screen has its own sound: silence the small window so they don't talk over each other.
  const open = () => {
    setMuted(true);
    web.current?.injectJavaScript('setMuted(true);true;');
    setStory(true);
  };
  const label = ad.advertiserName;

  return (
    <Animated.View
      style={[styles.card, { width: cardW, height: H, transform: pos.getTranslateTransform() }]}
      {...pan.panHandlers}
    >
      <View style={[styles.video, { height: videoH }]}>
        {focused ? (
          <Web
            key={ad.adId}
            ref={web}
            source={{ html: adVideoHtml(adUrl(ad.media[0] ?? '')), baseUrl: adUrl('/') }}
            originWhitelist={['*']}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
            scrollEnabled={false}
            bounces={false}
            pointerEvents="none"
            onLoadEnd={applySound}
            onMessage={onMessage}
            style={styles.web}
          />
        ) : null}
        {/* Taps land here (not in the web page): watch full screen. */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={open}
          accessibilityLabel={ad.house ? 'Watch the YouMart video' : `Ad from ${label}`}
        />
        <Pressable style={[styles.round, styles.close]} onPress={close} hitSlop={8}>
          <Ionicons name="close" size={14} color="#ffffff" />
        </Pressable>
        <Pressable style={[styles.round, styles.sound]} onPress={toggleSound} hitSlop={8}>
          <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={13} color="#ffffff" />
        </Pressable>
      </View>
      <Pressable style={styles.band} onPress={open}>
        <Text style={styles.brand} numberOfLines={1} maxFontSizeMultiplier={1}>
          {label}
        </Text>
        {ad.house ? null : (
          <View style={styles.adTag}>
            <Text style={styles.adTagText} maxFontSizeMultiplier={1}>
              Ad
            </Text>
          </View>
        )}
      </Pressable>
      <AdStory ad={ad} visible={story} onClose={() => setStory(false)} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: W,
    height: VIDEO_H + BAND_H,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#000',
    borderWidth: 2,
    borderColor: '#ffffff',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
    zIndex: 50,
  },
  video: { width: '100%', height: VIDEO_H, backgroundColor: '#000' },
  web: { flex: 1, backgroundColor: '#000' },
  round: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  close: { top: 5, right: 5 },
  sound: { bottom: 5, left: 5 },
  band: {
    height: BAND_H,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    backgroundColor: '#0142aa',
  },
  brand: { flex: 1, fontFamily: font.uiBold, fontSize: 11.5, color: '#ffffff' },
  adTag: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  adTagText: { fontFamily: font.uiBold, fontSize: 10, color: '#ffffff' },
});

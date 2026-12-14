/**
 * Escenas animadas de la bienvenida (pantallas 1 a 3).
 * Cada escena usa un reloj propio (`p`, de 0 a 1 en bucle) y cada pieza interpola sobre él,
 * así la secuencia se lee como un solo momento. Con «reducir movimiento» quedan quietas en su estado final.
 */
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  FadeIn,
  FadeOut,
  interpolate,
  interpolateColor,
  SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

export const SCENE_HEIGHT = 264;
// Marco del «video»: casi negro sobre fondo claro; en oscuro un punto más claro que el fondo para que se vea.
const subtitleBg = (background: string) => (background === Colors.dark.background ? Colors.dark.surfaceMuted : "#0B0912");
const C = Extrapolation.CLAMP;

/** Reloj en bucle; con movimiento reducido queda fijo en `still`. */
function useLoop(durationMs: number, still: number) {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? still : 0);
  useEffect(() => {
    if (reduced) return;
    p.value = withRepeat(withTiming(1, { duration: durationMs, easing: Easing.linear }), -1, false);
  }, [durationMs, reduced, p]);
  return { p, reduced };
}

const ease = (p: SharedValue<number>, a: number, b: number) => {
  "worklet";
  const t = interpolate(p.value, [a, b], [0, 1], C);
  return 1 - Math.pow(1 - t, 3); // salida exponencial suave
};

/* ───────────────────────── 1 · Tus palabras ───────────────────────── */

export function SceneYourWords({ width }: { width: number }) {
  const colors = useTheme();
  const { t } = useTranslation();
  const { p } = useLoop(4600, 0.7);
  const rowX = useSharedValue(0);
  const lineCY = useSharedValue(SCENE_HEIGHT - 30); // centro de la línea de subtítulo
  const span = useSharedValue({ x: 0, w: 0 });

  const CARD_CY = 62; // centro de la carta
  const SCREEN_H = 112;

  const highlight = useAnimatedStyle(() => {
    const on = interpolate(p.value, [0.1, 0.18, 0.9, 0.97], [0, 1, 1, 0], C);
    return {
      backgroundColor: interpolateColor(on, [0, 1], ["rgba(94,234,212,0)", colors.brandMint]),
    };
  });
  const highlightText = useAnimatedStyle(() => {
    const on = interpolate(p.value, [0.1, 0.18, 0.9, 0.97], [0, 1, 1, 0], C);
    return { color: interpolateColor(on, [0, 1], ["#FFFFFF", colors.brandInk]) };
  });

  const flyer = useAnimatedStyle(() => {
    const k = ease(p, 0.24, 0.46);
    const dx = width / 2 - (rowX.value + span.value.x + span.value.w / 2);
    const dy = CARD_CY - lineCY.value;
    return {
      left: span.value.x,
      opacity: interpolate(p.value, [0.23, 0.25, 0.44, 0.5], [0, 1, 1, 0], C),
      transform: [{ translateX: dx * k }, { translateY: dy * k }, { scale: 1 + 0.25 * k }],
    };
  });

  const cardContent = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.44, 0.54, 0.88, 0.96], [0, 1, 1, 0], C),
    transform: [{ translateY: interpolate(p.value, [0.44, 0.54], [6, 0], C) }],
  }));
  const placeholder = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.4, 0.46, 0.94, 1], [1, 0, 0, 1], C),
  }));
  const card = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(p.value, [0.44, 0.5, 0.58], [1, 1.05, 1], C) }],
  }));
  const badge = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.52, 0.58, 0.86, 0.92], [0, 1, 1, 0], C),
    transform: [{ scale: interpolate(p.value, [0.52, 0.6], [0.6, 1], C) }],
  }));

  return (
    <View style={{ width, height: SCENE_HEIGHT }}>
      <Animated.View style={[s.wordCard, { backgroundColor: colors.brandInk, left: width / 2 - 104 }, card]}>
        <Animated.View style={[StyleSheet.absoluteFill, s.center, placeholder]}>
          <View style={[s.line, { width: 96, backgroundColor: "rgba(139,92,246,0.35)" }]} />
          <View style={[s.line, { width: 64, backgroundColor: "rgba(139,92,246,0.2)", marginTop: 10 }]} />
        </Animated.View>
        <Animated.View style={[s.center, cardContent]}>
          <Text style={[s.cardWord, { color: colors.brandMint }]}>get rid of</Text>
          <Text style={s.cardMeaning}>{t("onboarding.s1.meaning")}</Text>
        </Animated.View>
        <Animated.View style={[s.badge, { backgroundColor: colors.brandMint }, badge]}>
          <Text style={[s.badgeText, { color: colors.brandInk }]}>+1</Text>
        </Animated.View>
      </Animated.View>

      <View style={[s.screen, { backgroundColor: subtitleBg(colors.background) }]}>
        <View style={s.playRow}>
          <Ionicons name="play" size={14} color="rgba(255,255,255,0.55)" />
          <View style={s.track}>
            <View style={[s.trackFill, { backgroundColor: colors.brandViolet }]} />
          </View>
        </View>
        <View
          style={s.subtitleRow}
          onLayout={(e: LayoutChangeEvent) => {
            const l = e.nativeEvent.layout;
            rowX.value = l.x;
            lineCY.value = SCENE_HEIGHT - SCREEN_H + l.y + l.height / 2;
          }}
        >
          <Text style={s.subtitle}>I need to</Text>
          <Animated.View
            style={[s.spanBox, highlight]}
            onLayout={(e) => {
              span.value = { x: e.nativeEvent.layout.x, w: e.nativeEvent.layout.width };
            }}
          >
            <Animated.Text style={[s.subtitle, s.spanText, highlightText]}>get rid of</Animated.Text>
          </Animated.View>
          <Text style={s.subtitle}>this habit</Text>
          <Animated.View pointerEvents="none" style={[s.spanBox, s.flyer, { backgroundColor: colors.brandMint }, flyer]}>
            <Text style={[s.subtitle, s.spanText, { color: colors.brandInk }]}>get rid of</Text>
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

/* ───────────────────────── 2 · Captura ───────────────────────── */

type Source = { key: string; icon: keyof typeof Ionicons.glyphMap; pos: object };

export function SceneCapture({ width }: { width: number }) {
  const colors = useTheme();
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const { p } = useLoop(5200, 0.99);
  const intro = useSharedValue(reduced ? 1 : 0);
  const centers = useSharedValue<{ x: number; y: number }[]>([]);
  const [count, setCount] = useState(reduced ? 17 : 12);

  const CARD_W = 108;
  const CARD_H = 132;
  const CARD_TOP = 62;
  const cx = width / 2;
  const cy = CARD_TOP + CARD_H / 2;

  const sources: Source[] = useMemo(
    () => [
      { key: "series", icon: "tv-outline", pos: { left: 0, top: 6 } },
      { key: "youtube", icon: "logo-youtube", pos: { right: 0, top: 6 } },
      { key: "books", icon: "book-outline", pos: { left: 0, top: 112 } },
      { key: "photo", icon: "camera-outline", pos: { right: 0, top: 112 } },
      { key: "extension", icon: "extension-puzzle-outline", pos: { top: SCENE_HEIGHT - 42 } },
    ],
    []
  );

  useEffect(() => {
    if (!reduced) intro.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [reduced, intro]);

  // El contador sube cuando cada punto llega a la carta.
  useAnimatedReaction(
    () => Math.max(0, Math.min(5, Math.floor((p.value - 0.3) / 0.1) + 1)),
    (n, prev) => {
      if (n !== prev) scheduleOnRN(setCount, 12 + n);
    }
  );

  const card = useAnimatedStyle(() => {
    const local = (p.value - 0.3) % 0.1;
    const pulse = p.value > 0.3 && p.value < 0.82 && local < 0.025 ? 1 - local / 0.025 : 0;
    return { transform: [{ scale: 1 + 0.045 * pulse }] };
  });

  return (
    <View style={{ width, height: SCENE_HEIGHT }}>
      <Animated.View
        style={[
          s.deckCard,
          { width: CARD_W, height: CARD_H, top: CARD_TOP, left: cx - CARD_W / 2, backgroundColor: colors.brandInk },
          card,
        ]}
      >
        <Text style={[s.deckCount, { color: colors.brandMint }]}>{count}</Text>
        <Text style={s.deckLabel}>{t("onboarding.s2.deck")}</Text>
      </Animated.View>

      {sources.map((src, i) => (
        <SourceChip
          key={src.key}
          index={i}
          src={src}
          label={t(`onboarding.s2.${src.key}`)}
          intro={intro}
          p={p}
          centers={centers}
          target={{ x: cx, y: cy }}
          center={src.key === "extension"}
        />
      ))}
    </View>
  );
}

function SourceChip({
  index,
  src,
  label,
  intro,
  p,
  centers,
  target,
  center,
}: {
  index: number;
  src: Source;
  label: string;
  intro: SharedValue<number>;
  p: SharedValue<number>;
  centers: SharedValue<{ x: number; y: number }[]>;
  target: { x: number; y: number };
  center: boolean;
}) {
  const colors = useTheme();
  const origin = useSharedValue({ x: 0, y: 0 });

  const chip = useAnimatedStyle(() => {
    const k = interpolate(intro.value, [index * 0.12, index * 0.12 + 0.5], [0, 1], C);
    // se enciende mientras su punto viaja
    const start = 0.3 + index * 0.1;
    const lit = interpolate(p.value, [start - 0.02, start, start + 0.08, start + 0.1], [0, 1, 1, 0], C);
    return {
      opacity: k,
      transform: [{ translateY: (1 - k) * 10 }, { scale: 0.92 + 0.08 * k + 0.04 * lit }],
    };
  });

  const dot = useAnimatedStyle(() => {
    const start = 0.3 + index * 0.1;
    const k = interpolate(p.value, [start, start + 0.09], [0, 1], C);
    const e = 1 - Math.pow(1 - k, 2);
    const visible = p.value >= start && p.value <= start + 0.09;
    return {
      opacity: visible ? 1 : 0,
      transform: [
        { translateX: origin.value.x + (target.x - origin.value.x) * e - 5 },
        { translateY: origin.value.y + (target.y - origin.value.y) * e - 5 },
        { scale: 1 - 0.4 * e },
      ],
    };
  });

  return (
    <>
      <Animated.View
        style={[
          s.chip,
          src.pos,
          center && { left: 0, right: 0, alignSelf: "center", alignItems: "center", backgroundColor: "transparent" },
          chip,
        ]}
        onLayout={(e) => {
          const l = e.nativeEvent.layout;
          origin.value = { x: l.x + l.width / 2, y: l.y + l.height / 2 };
        }}
      >
        <View style={[s.chipInner, { backgroundColor: colors.surfaceMuted }]}>
          <Ionicons name={src.icon} size={16} color={colors.text} />
          <Text style={[s.chipText, { color: colors.text }]}>{label}</Text>
        </View>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[s.dot, { backgroundColor: colors.brandMint }, dot]} />
    </>
  );
}

/* ───────────────────────── 3 · Practica ───────────────────────── */

const MODES = [
  { key: "speak", icon: "mic-outline" },
  { key: "games", icon: "game-controller-outline" },
  { key: "dictation", icon: "headset-outline" },
] as const;

export function ScenePractice({ width }: { width: number }) {
  const colors = useTheme();
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const [mode, setMode] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setMode((m) => (m + 1) % MODES.length), 3000);
    return () => clearInterval(id);
  }, [reduced]);

  return (
    <View style={{ width, height: SCENE_HEIGHT, alignItems: "center" }}>
      <View style={[s.practiceCard, { backgroundColor: colors.brandInk }]}>
        <Text style={[s.cardWord, { color: colors.brandMint }]}>get rid of</Text>
        <Text style={s.cardMeaning}>{t("onboarding.s1.meaning")}</Text>
      </View>

      <View style={[s.modes, { backgroundColor: colors.surfaceMuted }]}>
        {MODES.map((m, i) => {
          const on = i === mode;
          return (
            <View key={m.key} style={[s.mode, on && { backgroundColor: colors.surface }]}>
              <Ionicons name={m.icon} size={15} color={on ? colors.text : colors.textSecondary} />
              <Text style={[s.modeText, { color: on ? colors.text : colors.textSecondary }]} numberOfLines={1}>
                {t(`onboarding.s3.${m.key}`)}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={s.demo}>
        <Animated.View key={mode} entering={FadeIn.duration(260)} exiting={FadeOut.duration(160)} style={[StyleSheet.absoluteFill, s.center]}>
          {mode === 0 && <SpeakDemo />}
          {mode === 1 && <MatchDemo />}
          {mode === 2 && <DictationDemo />}
        </Animated.View>
      </View>
    </View>
  );
}

function SpeakDemo() {
  const colors = useTheme();
  const { t } = useTranslation();
  const { p } = useLoop(3000, 0.9);
  const bars = useMemo(() => Array.from({ length: 16 }, (_, i) => i), []);
  const done = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.58, 0.66], [0, 1], C),
    transform: [{ translateY: interpolate(p.value, [0.58, 0.66], [6, 0], C) }],
  }));
  return (
    <View style={s.center}>
      <View style={s.wave}>
        {bars.map((i) => (
          <WaveBar key={i} i={i} p={p} color={colors.brandViolet} />
        ))}
      </View>
      <Animated.View style={[s.result, { backgroundColor: colors.brandMint }, done]}>
        <Ionicons name="checkmark" size={14} color={colors.brandInk} />
        <Text style={[s.resultText, { color: colors.brandInk }]}>{t("onboarding.s3.wellSaid")}</Text>
      </Animated.View>
    </View>
  );
}

function WaveBar({ i, p, color }: { i: number; p: SharedValue<number>; color: string }) {
  const st = useAnimatedStyle(() => {
    const talking = interpolate(p.value, [0.05, 0.12, 0.5, 0.58], [0, 1, 1, 0], C);
    const h = 6 + talking * (10 + 16 * Math.abs(Math.sin(p.value * 38 + i * 0.9)));
    return { height: h };
  });
  return <Animated.View style={[s.bar, { backgroundColor: color }, st]} />;
}

function MatchDemo() {
  const colors = useTheme();
  const { t } = useTranslation();
  const { p } = useLoop(3000, 0.9);
  const left = useAnimatedStyle(() => ({ transform: [{ translateX: -38 * (1 - ease(p, 0.15, 0.45)) }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ translateX: 38 * (1 - ease(p, 0.15, 0.45)) }] }));
  const tile = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(interpolate(p.value, [0.45, 0.52], [0, 1], C), [0, 1], [colors.surfaceMuted, colors.brandMint]),
  }));
  const tileText = useAnimatedStyle(() => ({
    color: interpolateColor(interpolate(p.value, [0.45, 0.52], [0, 1], C), [0, 1], [colors.text, colors.brandInk]),
  }));
  return (
    <View style={s.matchRow}>
      <Animated.View style={[s.tile, tile, left]}>
        <Animated.Text style={[s.tileText, tileText]}>get rid of</Animated.Text>
      </Animated.View>
      <Animated.View style={[s.tile, tile, right]}>
        <Animated.Text style={[s.tileText, tileText]}>{t("onboarding.s1.meaning")}</Animated.Text>
      </Animated.View>
    </View>
  );
}

function DictationDemo() {
  const colors = useTheme();
  const reduced = useReducedMotion();
  const target = "get rid of";
  const [n, setN] = useState(reduced ? target.length : 0);
  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setN((v) => (v >= target.length + 8 ? 0 : v + 1)), 110);
    return () => clearInterval(id);
  }, [reduced]);
  const typed = target.slice(0, Math.min(n, target.length));
  const finished = n >= target.length;
  return (
    <View style={s.center}>
      <View style={[s.dictation, { backgroundColor: colors.surfaceMuted }]}>
        <Ionicons name="volume-high-outline" size={16} color={colors.textSecondary} />
        <Text style={[s.dictationText, { color: colors.text }]}>
          {typed}
          {!finished && <Text style={{ color: colors.brandViolet }}>|</Text>}
        </Text>
        {finished && <Ionicons name="checkmark-circle" size={18} color={colors.success} />}
      </View>
    </View>
  );
}

/* ───────────────────────── estilos ───────────────────────── */

const s = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  wordCard: {
    position: "absolute",
    top: 0,
    width: 208,
    height: 124,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  line: { height: 10, borderRadius: 5 },
  cardWord: { fontFamily: "Outfit_700Bold", fontSize: 24, letterSpacing: -0.4 },
  cardMeaning: { fontFamily: "Outfit_400Regular", fontSize: 14, color: "rgba(255,255,255,0.72)", marginTop: 4 },
  badge: {
    position: "absolute",
    top: -8,
    right: -8,
    borderRadius: 12,
    paddingHorizontal: 8,
    height: 24,
    justifyContent: "center",
  },
  badgeText: { fontFamily: "Outfit_700Bold", fontSize: 13 },
  screen: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 112, // = SCREEN_H
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingBottom: 18,
    justifyContent: "flex-end",
  },
  playRow: { position: "absolute", top: 14, left: 14, right: 14, flexDirection: "row", alignItems: "center", gap: 8 },
  track: { flex: 1, height: 3, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.18)" },
  trackFill: { width: "42%", height: 3, borderRadius: 2 },
  subtitleRow: { flexDirection: "row", alignItems: "center", alignSelf: "center", gap: 3 },
  subtitle: { fontFamily: "Outfit_500Medium", fontSize: 16, color: "#FFFFFF" },
  spanBox: { borderRadius: 6, paddingHorizontal: 4, paddingVertical: 1, marginHorizontal: 1 },
  spanText: { fontFamily: "Outfit_700Bold" },
  flyer: { position: "absolute", top: 0, zIndex: 5 },
  deckCard: {
    position: "absolute",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  deckCount: { fontFamily: "Outfit_700Bold", fontSize: 40, letterSpacing: -1, fontVariant: ["tabular-nums"] },
  deckLabel: { fontFamily: "Outfit_500Medium", fontSize: 13, color: "rgba(255,255,255,0.72)" },
  chip: { position: "absolute" },
  chipInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
  },
  chipText: { fontFamily: "Outfit_500Medium", fontSize: 13 },
  dot: { position: "absolute", left: 0, top: 0, width: 10, height: 10, borderRadius: 5 },
  practiceCard: {
    width: 208,
    height: 104,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  modes: { flexDirection: "row", borderRadius: 12, padding: 4, marginTop: 22, gap: 2 },
  mode: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, height: 32, borderRadius: 9 },
  modeText: { fontFamily: "Outfit_500Medium", fontSize: 13 },
  demo: { height: 96, justifyContent: "center", alignItems: "center", alignSelf: "stretch" },
  wave: { flexDirection: "row", alignItems: "center", gap: 4, height: 36 },
  bar: { width: 4, borderRadius: 2 },
  result: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 12, paddingHorizontal: 10, height: 26, marginTop: 10 },
  resultText: { fontFamily: "Outfit_700Bold", fontSize: 13 },
  matchRow: { flexDirection: "row", gap: 10 },
  tile: { borderRadius: 12, paddingHorizontal: 14, height: 44, justifyContent: "center" },
  tileText: { fontFamily: "Outfit_500Medium", fontSize: 15 },
  dictation: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, paddingHorizontal: 14, height: 46, minWidth: 200 },
  dictationText: { fontFamily: "Outfit_500Medium", fontSize: 17, flex: 1 },
});

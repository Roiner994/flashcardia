/**
 * Escenas de la bienvenida: ilustración (hecha con ChatGPT, un personaje distinto en cada una)
 * + lo que se mueve, animado en código encima (tarjetas, ondas, chispas).
 * Cada escena tiene un reloj propio `p` (0→1 en bucle); las piezas interpolan sobre él.
 * Las posiciones van en fracciones del cuadro de la ilustración (0–1), medidas sobre la imagen.
 * Con «reducir movimiento» la escena queda quieta en un cuadro representativo.
 */
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { Image } from "expo-image";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

const C = Extrapolation.CLAMP;

/** Reloj en bucle; con movimiento reducido queda fijo en `still`. */
function useLoop(durationMs: number, still: number) {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? still : 0);
  useEffect(() => {
    if (reduced) return;
    p.value = withRepeat(withTiming(1, { duration: durationMs, easing: Easing.linear }), -1, false);
  }, [durationMs, reduced, p]);
  return p;
}

/** 0→1 entre a y b con salida suave. */
const ease = (v: number, a: number, b: number) => {
  "worklet";
  const t = interpolate(v, [a, b], [0, 1], C);
  return 1 - Math.pow(1 - t, 3);
};

/** Respiración leve de toda la ilustración, para que nunca quede muerta. */
function useBreath(p: SharedValue<number>) {
  return useAnimatedStyle(() => ({
    transform: [{ translateY: Math.sin(p.value * Math.PI * 2) * 2.5 }],
  }));
}

/* ───────────────────────── 1 · Tus palabras (la tele) ───────────────────────── */

export function SceneWatch({ size }: { size: number }) {
  const colors = useTheme();
  const p = useLoop(4200, 0.62);
  const breath = useBreath(p);

  const FROM = { x: 0.795, y: 0.49 }; // centro de la pantalla de la tele
  const TO = { x: 0.56, y: 0.19 }; // sobre la mano levantada
  const CW = Math.max(72, size * 0.25); // ancho mínimo para que «figure out» quepa en una línea
  const CH = CW * 1.3;

  const card = useAnimatedStyle(() => {
    const k = ease(p.value, 0.1, 0.46);
    const x = (FROM.x + (TO.x - FROM.x) * k) * size;
    const y = (FROM.y + (TO.y - FROM.y) * k - 0.12 * Math.sin(Math.PI * k)) * size;
    const land = interpolate(p.value, [0.46, 0.52, 0.6], [1, 1.1, 1], C);
    const wobble = p.value > 0.6 ? Math.sin((p.value - 0.6) * 30) * 2.5 * (1 - (p.value - 0.6) / 0.3) : 0;
    return {
      opacity: interpolate(p.value, [0.08, 0.14, 0.86, 0.94], [0, 1, 1, 0], C),
      transform: [
        { translateX: x - CW / 2 },
        { translateY: y - CH / 2 },
        { rotate: `${-28 + 36 * k + Math.max(0, wobble)}deg` },
        { scale: (0.3 + 0.7 * k) * land },
      ],
    };
  });

  // Líneas de movimiento del logo, detrás de la tarjeta mientras vuela.
  const lines = useAnimatedStyle(() => {
    const k = ease(p.value, 0.1, 0.46);
    const x = (FROM.x + (TO.x - FROM.x) * k) * size;
    const y = (FROM.y + (TO.y - FROM.y) * k - 0.12 * Math.sin(Math.PI * k)) * size;
    return {
      opacity: interpolate(p.value, [0.14, 0.2, 0.42, 0.5], [0, 1, 1, 0], C),
      transform: [{ translateX: x + CW * 0.55 }, { translateY: y - 18 }, { rotate: "-24deg" }],
    };
  });

  const flash = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.02, 0.1, 0.2], [0, 0.55, 0], C),
  }));

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, breath]}>
        <Image source={require("@assets/images/onboarding/watch.webp")} style={StyleSheet.absoluteFill} contentFit="contain" />
        <Animated.View
          pointerEvents="none"
          style={[
            s.flash,
            { left: size * 0.65, top: size * 0.37, width: size * 0.29, height: size * 0.24, borderRadius: size * 0.02 },
            flash,
          ]}
        />
      </Animated.View>

      <Animated.View pointerEvents="none" style={[s.lines, lines]}>
        {[22, 30, 16].map((w, i) => (
          <View key={i} style={[s.lineBar, { width: w, backgroundColor: colors.brandViolet, marginLeft: i === 1 ? 0 : 6 }]} />
        ))}
      </Animated.View>

      <Animated.View pointerEvents="none" style={[s.card, { width: CW, height: CH, backgroundColor: colors.brandMint }, card]}>
        <Text style={[s.cardWord, { color: colors.brandInk, fontSize: Math.max(11, Math.min(15, size * 0.045)) }]} numberOfLines={1}>
          figure out
        </Text>
      </Animated.View>
    </View>
  );
}


/* ───────────────────────── 2 · Captura (de todas partes al teléfono) ───────────────────────── */

type Box = { l: number; t: number; r: number; b: number };
const PHONE = { x: 0.53, y: 0.6 };
// Capas que flotan, recortadas de la ilustración (fracciones medidas sobre la imagen original).
const FLOATERS: { key: string; src: number; box: Box }[] = [
  { key: "laptop", src: require("@assets/images/onboarding/capture-laptop.webp"), box: { l: 0.2177, t: 0.1005, r: 0.4665, b: 0.3038 } },
  { key: "tv", src: require("@assets/images/onboarding/capture-tv.webp"), box: { l: 0.5821, t: 0.118, r: 0.8325, b: 0.3596 } },
  { key: "play", src: require("@assets/images/onboarding/capture-play.webp"), box: { l: 0.748, t: 0.3884, r: 0.9466, b: 0.5391 } },
];
// De dónde sale cada tarjeta: los tres objetos y el libro.
const SOURCES = [
  { x: 0.343, y: 0.2 },
  { x: 0.71, y: 0.237 },
  { x: 0.847, y: 0.462 },
  { x: 0.77, y: 0.66 },
];
const LAUNCH = 0.08;
const GAP = 0.2;
const FLIGHT = 0.15;

export function SceneCapture({ size }: { size: number }) {
  const colors = useTheme();
  const reduced = useReducedMotion();
  const p = useLoop(5200, 0.96);
  const breath = useBreath(p);
  const [count, setCount] = useState(reduced ? 4 : 0);

  useAnimatedReaction(
    () => SOURCES.filter((_, i) => p.value >= LAUNCH + i * GAP + FLIGHT && p.value < 0.97).length,
    (n, prev) => {
      if (n !== prev) scheduleOnRN(setCount, n);
    }
  );

  const badge = useAnimatedStyle(() => {
    const i = Math.floor((p.value - LAUNCH - FLIGHT) / GAP);
    const since = p.value - (LAUNCH + i * GAP + FLIGHT);
    const pop = i >= 0 && i < SOURCES.length && since < 0.05 ? 1 - since / 0.05 : 0;
    return {
      opacity: interpolate(p.value, [LAUNCH + FLIGHT - 0.01, LAUNCH + FLIGHT, 0.93, 0.98], [0, 1, 1, 0], C),
      transform: [{ scale: 1 + 0.25 * pop }],
    };
  });

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, breath]}>
        <Image source={require("@assets/images/onboarding/capture.webp")} style={StyleSheet.absoluteFill} contentFit="contain" />
      </Animated.View>
      {FLOATERS.map((f, i) => (
        <Floater key={f.key} index={i} src={f.src} box={f.box} size={size} p={p} />
      ))}
      {SOURCES.map((src, i) => (
        <FlyingCard key={i} index={i} from={src} size={size} p={p} color={colors.brandMint} />
      ))}
      <Animated.View
        pointerEvents="none"
        style={[s.badge, { left: size * 0.565, top: size * 0.585, backgroundColor: colors.brandMint }, badge]}
      >
        <Text style={[s.badgeText, { color: colors.brandInk }]}>+{count}</Text>
      </Animated.View>
    </View>
  );
}

function Floater({ index, src, box, size, p }: { index: number; src: number; box: Box; size: number; p: SharedValue<number> }) {
  const st = useAnimatedStyle(() => {
    const launch = LAUNCH + index * GAP;
    const pop = interpolate(p.value, [launch - 0.02, launch, launch + 0.05], [0, 1, 0], C);
    const t = p.value * Math.PI * 2 * 2 + index * 1.7;
    return {
      transform: [{ translateY: Math.sin(t) * 4 }, { rotate: `${Math.sin(t + 1) * 2.5}deg` }, { scale: 1 + 0.08 * pop }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", left: box.l * size, top: box.t * size, width: (box.r - box.l) * size, height: (box.b - box.t) * size }, st]}
    >
      <Image source={src} style={StyleSheet.absoluteFill} contentFit="contain" />
    </Animated.View>
  );
}

function FlyingCard({ index, from, size, p, color }: { index: number; from: { x: number; y: number }; size: number; p: SharedValue<number>; color: string }) {
  const W = size * 0.075;
  const H = W * 1.3;
  const st = useAnimatedStyle(() => {
    const a = LAUNCH + index * GAP;
    const k = ease(p.value, a, a + FLIGHT);
    const x = (from.x + (PHONE.x - from.x) * k) * size;
    const y = (from.y + (PHONE.y - from.y) * k - 0.08 * Math.sin(Math.PI * k)) * size;
    const visible = p.value >= a && p.value <= a + FLIGHT;
    return {
      opacity: visible ? interpolate(k, [0, 0.1, 0.85, 1], [0, 1, 1, 0], C) : 0,
      transform: [
        { translateX: x - W / 2 },
        { translateY: y - H / 2 },
        { rotate: `${(1 - k) * (index % 2 ? 24 : -24)}deg` },
        { scale: 1.1 - 0.5 * k },
      ],
    };
  });
  return <Animated.View pointerEvents="none" style={[s.miniCard, { width: W, height: H, backgroundColor: color }, st]} />;
}


/* ───────────────────────── 3 · Practica en voz alta ───────────────────────── */

const SPEAK_FLOATERS: { key: string; src: number; box: Box; amp: number }[] = [
  { key: "controller", src: require("@assets/images/onboarding/speak-controller.webp"), box: { l: 0.0431, t: 0.1388, r: 0.2504, b: 0.3038 }, amp: 5 },
  { key: "star", src: require("@assets/images/onboarding/speak-star.webp"), box: { l: 0.2241, t: 0.0662, r: 0.3437, b: 0.1826 }, amp: 7 },
];
const SPARKS_BOX: Box = { l: 0.5558, t: 0.2344, r: 0.6778, b: 0.3557 };
const MOUTH = { x: 0.72, y: 0.52 }; // donde nacen las ondas, junto al teléfono

export function ScenePractice({ size }: { size: number }) {
  const colors = useTheme();
  const { t } = useTranslation();
  const p = useLoop(4000, 0.7);
  const breath = useBreath(p);

  const sparks = useAnimatedStyle(() => {
    const talk = interpolate(p.value, [0.05, 0.1, 0.5, 0.55], [0, 1, 1, 0], C);
    const flick = 1 + 0.12 * talk * Math.abs(Math.sin(p.value * 40));
    return { transform: [{ scale: flick }], opacity: 0.55 + 0.45 * Math.max(talk, interpolate(p.value, [0.55, 0.62, 0.9], [0, 1, 0.6], C)) };
  });

  const bubble = useAnimatedStyle(() => {
    const k = interpolate(p.value, [0.55, 0.62], [0, 1], C);
    const pop = interpolate(p.value, [0.55, 0.6, 0.66], [0.6, 1.12, 1], C);
    return {
      opacity: interpolate(p.value, [0.55, 0.6, 0.9, 0.96], [0, 1, 1, 0], C),
      transform: [{ translateY: (1 - k) * 8 }, { scale: pop }],
    };
  });

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, breath]}>
        <Image source={require("@assets/images/onboarding/speak.webp")} style={StyleSheet.absoluteFill} contentFit="contain" />
      </Animated.View>
      {SPEAK_FLOATERS.map((f, i) => (
        <Bobber key={f.key} index={i} src={f.src} box={f.box} amp={f.amp} size={size} p={p} />
      ))}
      <Animated.View
        pointerEvents="none"
        style={[{ position: "absolute", left: SPARKS_BOX.l * size, top: SPARKS_BOX.t * size, width: (SPARKS_BOX.r - SPARKS_BOX.l) * size, height: (SPARKS_BOX.b - SPARKS_BOX.t) * size }, sparks]}
      >
        <Image source={require("@assets/images/onboarding/speak-sparks.webp")} style={StyleSheet.absoluteFill} contentFit="contain" />
      </Animated.View>
      {[0, 1, 2].map((i) => (
        <Wave key={i} index={i} size={size} p={p} color={colors.brandViolet} />
      ))}
      <Animated.View
        pointerEvents="none"
        style={[s.bubble, { left: size * 0.6, top: size * 0.7, backgroundColor: colors.brandMint }, bubble]}
      >
        <Ionicons name="checkmark-circle" size={Math.max(14, size * 0.05)} color={colors.brandInk} />
        <Text style={[s.bubbleText, { color: colors.brandInk, fontSize: Math.max(12, size * 0.045) }]}>{t("onboarding.s3.wellSaid")}</Text>
      </Animated.View>
    </View>
  );
}

function Bobber({ index, src, box, amp, size, p }: { index: number; src: number; box: Box; amp: number; size: number; p: SharedValue<number> }) {
  const st = useAnimatedStyle(() => {
    const t = p.value * Math.PI * 2 * 2 + index * 2.1;
    return { transform: [{ translateY: Math.sin(t) * amp }, { rotate: `${Math.sin(t + 0.8) * (index ? 10 : 4)}deg` }] };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", left: box.l * size, top: box.t * size, width: (box.r - box.l) * size, height: (box.b - box.t) * size }, st]}
    >
      <Image source={src} style={StyleSheet.absoluteFill} contentFit="contain" />
    </Animated.View>
  );
}

/** Onda de voz: un arco «)» que nace junto al teléfono, crece y se apaga. */
function Wave({ index, size, p, color }: { index: number; size: number; p: SharedValue<number>; color: string }) {
  const R = size * 0.09;
  const st = useAnimatedStyle(() => {
    // tres ondas desfasadas mientras habla (0.05–0.55)
    const phase = ((p.value - 0.05) * 3.2 + index / 3) % 1;
    const talking = p.value > 0.05 && p.value < 0.55;
    return {
      opacity: talking ? interpolate(phase, [0, 0.15, 1], [0, 1, 0], C) : 0,
      transform: [{ translateX: MOUTH.x * size + phase * size * 0.14 }, { translateY: MOUTH.y * size - R }, { scale: 0.6 + phase * 0.9 }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: R, height: R * 2 }, st]}>
      <Svg width={R} height={R * 2} viewBox="0 0 20 40">
        <Path d="M4 4 Q18 20 4 36" stroke={color} strokeWidth={4.5} strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}

/* ───────────────────────── estilos ───────────────────────── */

const s = StyleSheet.create({
  flash: { position: "absolute", backgroundColor: "#FFFFFF" },
  card: {
    position: "absolute",
    left: 0,
    top: 0,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  cardWord: { fontFamily: "Outfit_700Bold", textAlign: "center", lineHeight: 16 },
  lines: { position: "absolute", left: 0, top: 0, gap: 6 },
  lineBar: { height: 6, borderRadius: 3 },
  bubble: { position: "absolute", flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14 },
  bubbleText: { fontFamily: "Outfit_700Bold" },
  miniCard: { position: "absolute", left: 0, top: 0, borderRadius: 5 },
  badge: { position: "absolute", minWidth: 34, height: 26, borderRadius: 13, paddingHorizontal: 8, alignItems: "center", justifyContent: "center" },
  badgeText: { fontFamily: "Outfit_700Bold", fontSize: 14, fontVariant: ["tabular-nums"] },
});


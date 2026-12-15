/**
 * Escena animada de la bienvenida: video corto en bucle hecho con Google Flow
 * (las ilustraciones de ChatGPT como primer y último cuadro, así el bucle no tiene corte).
 * El video trae el fondo claro de la app pegado; por eso va dentro de una tarjeta redondeada,
 * que en tema claro se funde con la pantalla y en tema oscuro se ve como una ventana clara.
 * Con «reducir movimiento» se muestra el primer cuadro quieto.
 */
import { Colors } from "@constants/Colors";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

export type OnboardingScene = "watch" | "capture" | "speak";

const VIDEOS: Record<OnboardingScene, number> = {
  watch: require("@assets/videos/onboarding/watch.mp4"),
  capture: require("@assets/videos/onboarding/capture.mp4"),
  speak: require("@assets/videos/onboarding/speak.mp4"),
};
const POSTERS: Record<OnboardingScene, number> = {
  watch: require("@assets/videos/onboarding/watch.jpg"),
  capture: require("@assets/videos/onboarding/capture.jpg"),
  speak: require("@assets/videos/onboarding/speak.jpg"),
};

/** Proporción de los videos (720×540). */
export const SCENE_RATIO = 3 / 4;

export function SceneVideo({ scene, width }: { scene: OnboardingScene; width: number }) {
  const reduced = useReducedMotion();
  const player = useVideoPlayer(VIDEOS[scene], (p) => {
    p.loop = true;
    p.muted = true;
  });
  // En web, play() solo actúa sobre los <video> ya montados: se llama después de montar la vista.
  useEffect(() => {
    if (!reduced) player.play();
  }, [player, reduced]);

  return (
    <View
      style={[s.card, { width, height: width * SCENE_RATIO }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {/* El primer cuadro queda debajo mientras carga el video (y es lo único que se ve con movimiento reducido). */}
      <Image source={POSTERS[scene]} style={StyleSheet.absoluteFill} contentFit="cover" />
      {!reduced && (
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          nativeControls={false}
          allowsPictureInPicture={false}
          playsInline
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 24, overflow: "hidden", backgroundColor: Colors.light.background },
});

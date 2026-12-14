/**
 * Bienvenida de primer arranque: 4 pantallas.
 * 1 Tus palabras · 2 Captura · 3 Practica · 4 ¿Dónde te encuentras con el inglés? (lleva a la primera acción).
 * Diseño: docs/specs/2026-12-14-bienvenida-design.md (fuera del repo, en ~/myBrain/flashcardia).
 */
import { Ionicons } from "@expo/vector-icons";
import { GoalPicker } from "@components/onboarding/GoalPicker";
import { goalRoute, OnboardingGoal } from "@components/onboarding/goals";
import { SCENE_HEIGHT, SceneCapture, ScenePractice, SceneYourWords } from "@components/onboarding/Scenes";
import { Button } from "@components/ui/Button";
import { useTheme } from "@hooks/useThemeColor";
import { useStore } from "@store/useStore";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BackHandler, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { FadeInLeft, FadeInRight } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

const STEPS = 4;
const MAX_W = 480;

export default function OnboardingScreen() {
  const { t } = useTranslation();
  const colors = useTheme();
  const router = useRouter();
  const completeOnboarding = useStore((st) => st.completeOnboarding);
  const { width: winW, height: winH } = useWindowDimensions();

  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [goal, setGoal] = useState<OnboardingGoal | null>(null);

  const colW = Math.min(winW, MAX_W);
  const sceneW = Math.min(colW - 48, 340);
  // En pantallas bajas (iPhone SE) la escena se achica para que los botones no se vayan abajo.
  const sceneScale = winH < 720 ? Math.max(0.78, (winH - 420) / SCENE_HEIGHT) : 1;

  const go = useCallback((to: number) => {
    if (to < 0 || to >= STEPS) return;
    setDir(to > step ? 1 : -1);
    setStep(to);
  }, [step]);

  const finish = useCallback(async (chosen: OnboardingGoal | null) => {
    await completeOnboarding(chosen ?? undefined);
    router.replace("/(tabs)");
    if (chosen) setTimeout(() => router.push(goalRoute(chosen) as never), 0);
  }, [completeOnboarding, router]);

  // Android: Atrás retrocede una pantalla en vez de salir.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (step === 0) return false;
      go(step - 1);
      return true;
    });
    return () => sub.remove();
  }, [step, go]);

  const swipe = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-24, 24])
    .failOffsetY([-16, 16])
    .onEnd((e) => {
      if (e.translationX < -60) go(step + 1);
      else if (e.translationX > 60) go(step - 1);
    });

  const isLast = step === STEPS - 1;
  const Entering = (dir === 1 ? FadeInRight : FadeInLeft).duration(340);

  const scene =
    step === 0 ? <SceneYourWords width={sceneW} /> :
    step === 1 ? <SceneCapture width={sceneW} /> :
    step === 2 ? <ScenePractice width={sceneW} /> : null;

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: colors.background }]}>
      <View style={[s.col, { width: colW }]}>
        {/* Barra superior: progreso + Saltar */}
        <View style={s.top}>
          <View style={s.progress} accessibilityLabel={t("onboarding.progress", { current: step + 1, total: STEPS })}>
            {Array.from({ length: STEPS }, (_, i) => (
              <View
                key={i}
                style={[s.seg, { backgroundColor: i <= step ? colors.text : colors.border, width: i === step ? 22 : 10 }]}
              />
            ))}
          </View>
          {!isLast && (
            <Pressable onPress={() => finish(null)} hitSlop={12} testID="onboarding-skip">
              <Text style={[s.skip, { color: colors.textSecondary }]}>{t("common.skip")}</Text>
            </Pressable>
          )}
        </View>

        <GestureDetector gesture={swipe}>
          <View style={s.body}>
            <Animated.View key={step} entering={Entering} style={s.stage}>
              {scene ? (
                <>
                  <View style={[s.sceneBox, { height: SCENE_HEIGHT * sceneScale }]}>
                    <View style={{ transform: [{ scale: sceneScale }] }}>{scene}</View>
                  </View>
                  <Text style={[s.title, { color: colors.text }]}>{t(`onboarding.s${step + 1}.title`)}</Text>
                  <Text style={[s.desc, { color: colors.textSecondary }]}>{t(`onboarding.s${step + 1}.body`)}</Text>
                </>
              ) : (
                <View style={s.goalStage}>
                  <Text style={[s.title, s.titleLeft, { color: colors.text }]}>{t("onboarding.s4.title")}</Text>
                  <Text style={[s.desc, s.titleLeft, { color: colors.textSecondary, marginBottom: 20 }]}>
                    {t("onboarding.s4.body")}
                  </Text>
                  <GoalPicker value={goal} onChange={setGoal} />
                </View>
              )}
            </Animated.View>
          </View>
        </GestureDetector>

        <View style={s.footer}>
          {step > 0 && (
            <Pressable
              onPress={() => go(step - 1)}
              accessibilityRole="button"
              accessibilityLabel={t("common.back")}
              style={[s.back, { backgroundColor: colors.surfaceMuted }]}
              testID="onboarding-back"
            >
              <Ionicons name="arrow-back" size={22} color={colors.text} />
            </Pressable>
          )}
          <Button
            title={isLast ? t("onboarding.start") : t("onboarding.next")}
            onPress={() => (isLast ? finish(goal) : go(step + 1))}
            size="lg"
            style={{ flex: 1 }}
            testID="onboarding-next"
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, alignItems: "center", justifyContent: "center" },
  col: { flex: 1, maxHeight: 820, paddingHorizontal: 24 }, // en escritorio el bloque queda centrado
  top: { height: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  progress: { flexDirection: "row", gap: 6, alignItems: "center" },
  seg: { height: 6, borderRadius: 3 },
  skip: { fontFamily: "Outfit_500Medium", fontSize: 15 },
  body: { flex: 1, justifyContent: "center" },
  stage: { alignItems: "center" },
  sceneBox: { justifyContent: "center", alignItems: "center", marginBottom: 32 },
  goalStage: { alignSelf: "stretch" },
  title: {
    fontFamily: "Outfit_700Bold",
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.6,
    textAlign: "center",
  },
  titleLeft: { textAlign: "left" },
  desc: {
    fontFamily: "Outfit_400Regular",
    fontSize: 16,
    lineHeight: 23,
    textAlign: "center",
    marginTop: 10,
    maxWidth: 360,
  },
  footer: { flexDirection: "row", gap: 10, paddingBottom: 16, paddingTop: 8 },
  back: { width: 56, height: 56, borderRadius: 14, alignItems: "center", justifyContent: "center" },
});

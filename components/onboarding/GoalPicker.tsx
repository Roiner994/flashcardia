import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { ONBOARDING_GOALS, OnboardingGoal } from "./goals";

/** Pantalla 4: «¿Dónde te encuentras con el inglés?». Una sola opción. */
export function GoalPicker({
  value,
  onChange,
}: {
  value: OnboardingGoal | null;
  onChange: (g: OnboardingGoal) => void;
}) {
  const colors = useTheme();
  const { t } = useTranslation();

  return (
    <View style={s.list} accessibilityRole="radiogroup">
      {ONBOARDING_GOALS.map(({ goal, icon }, i) => {
        const on = value === goal;
        return (
          <Animated.View key={goal} entering={FadeInDown.delay(80 * i).duration(380)}>
            <Pressable
              onPress={() => onChange(goal)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              testID={`goal-${goal}`}
              style={({ pressed, hovered }: any) => [
                s.row,
                { backgroundColor: on ? colors.surfaceMuted : colors.surface },
                (pressed || hovered) && !on && { backgroundColor: colors.surfaceMuted },
              ]}
            >
              <View style={[s.icon, { backgroundColor: on ? colors.brandInk : colors.surfaceMuted }]}>
                <Ionicons name={icon} size={20} color={on ? colors.brandMint : colors.text} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.title, { color: colors.text }]}>{t(`onboarding.s4.${goal}.title`)}</Text>
                <Text style={[s.body, { color: colors.textSecondary }]}>{t(`onboarding.s4.${goal}.body`)}</Text>
              </View>
              <View style={[s.radio, { borderColor: on ? colors.text : colors.border }]}>
                {on && <View style={[s.radioDot, { backgroundColor: colors.text }]} />}
              </View>
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  list: { gap: 8, alignSelf: "stretch" },
  row: { flexDirection: "row", alignItems: "center", gap: 14, padding: 12, borderRadius: 14 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: "Outfit_700Bold", fontSize: 16 },
  body: { fontFamily: "Outfit_400Regular", fontSize: 13, marginTop: 2, lineHeight: 18 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
});

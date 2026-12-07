import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

interface AnswerFeedbackProps {
  correct: boolean;
  /** Texto principal: «¡Bien!» o «Casi. Era: …» */
  title: string;
  /** Líneas de apoyo (frase completa, significado…). */
  lines?: string[];
}

/** Bien/mal con icono + texto (no solo color). */
export const AnswerFeedback = ({ correct, title, lines = [] }: AnswerFeedbackProps) => {
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const tone = correct ? colors.success : colors.error;
  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      <View style={styles.row}>
        <Ionicons name={correct ? "checkmark-circle" : "close-circle"} size={24} color={tone} />
        <Text style={[styles.title, { color: tone }]}>{title}</Text>
      </View>
      {lines.map((l) => (
        <Text key={l} style={styles.line}>{l}</Text>
      ))}
    </View>
  );
};

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    box: {
      width: "100%",
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 16,
      gap: 6,
    },
    row: { flexDirection: "row", alignItems: "center", gap: 8 },
    title: { flex: 1, fontSize: 17, fontWeight: "700" },
    line: { color: colors.text, fontSize: 16, lineHeight: 23 },
  });

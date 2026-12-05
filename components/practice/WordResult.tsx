import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { PronunciationResult } from "@services/PronunciationService";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

interface WordResultProps {
  result: PronunciationResult;
}

export const WordResult = ({ result }: WordResultProps) => {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const hasMissed = result.words.some((w) => w.status === "missed");

  return (
    <View style={styles.container}>
      <View style={styles.scoreRow}>
        <Text style={styles.scoreLabel}>{t("practice.score")}</Text>
        <Text style={styles.scoreValue}>{Math.round(result.score)}%</Text>
      </View>

      <Text style={styles.words} accessibilityLabel={result.words
        .map((w) => `${w.text}: ${w.status === "ok" ? t("practice.legendOk") : t("practice.legendMissed")}`)
        .join(", ")}>
        {result.words.map((w, i) => (
          <React.Fragment key={`${w.text}-${i}`}>
            <Text style={w.status === "ok" ? styles.wordOk : styles.wordMissed}>{w.text}</Text>
            {i < result.words.length - 1 ? " " : ""}
          </React.Fragment>
        ))}
      </Text>

      {hasMissed ? (
        <View style={styles.legend}>
          <Text style={[styles.legendText, { color: colors.success }]}>
            {t("practice.legendOk")}
          </Text>
          <Text style={[styles.legendText, styles.legendMissed, { color: colors.error }]}>
            {t("practice.legendMissed")}
          </Text>
        </View>
      ) : null}

      {result.transcript ? (
        <Text style={styles.heard}>
          {t("practice.heard", { text: result.transcript })}
        </Text>
      ) : null}

      {result.tip ? (
        <View style={styles.tipBox}>
          <Ionicons name="bulb-outline" size={20} color={colors.textSecondary} />
          <View style={styles.tipTextBox}>
            <Text style={styles.tipTitle}>{t("practice.tip")}</Text>
            <Text style={styles.tipText}>{result.tip}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
};

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: {
      width: "100%",
      backgroundColor: colors.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
      gap: 14,
    },
    scoreRow: {
      flexDirection: "row",
      alignItems: "baseline",
      gap: 6,
    },
    scoreLabel: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: "600",
      textTransform: "uppercase",
      letterSpacing: 1,
      marginRight: 6,
    },
    scoreValue: {
      color: colors.text,
      fontSize: 40,
      fontWeight: "800",
    },
    words: {
      fontSize: 24,
      lineHeight: 34,
    },
    wordOk: {
      color: colors.success,
      fontWeight: "500",
    },
    wordMissed: {
      color: colors.error,
      fontWeight: "800",
      textDecorationLine: "underline",
    },
    legend: {
      flexDirection: "row",
      gap: 16,
    },
    legendText: {
      fontSize: 13,
      fontWeight: "500",
    },
    legendMissed: {
      fontWeight: "800",
      textDecorationLine: "underline",
    },
    heard: {
      color: colors.textSecondary,
      fontSize: 14,
      fontStyle: "italic",
    },
    tipBox: {
      flexDirection: "row",
      gap: 12,
      backgroundColor: colors.background,
      borderRadius: 16,
      padding: 14,
    },
    tipTextBox: {
      flex: 1,
      gap: 2,
    },
    tipTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "700",
    },
    tipText: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
  });

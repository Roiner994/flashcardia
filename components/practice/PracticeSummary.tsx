import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import { PracticeSummaryData } from "@hooks/usePronunciationSession";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

interface PracticeSummaryProps {
  summary: PracticeSummaryData;
  onPracticeAgain: () => void;
  onDone: () => void;
}

export const PracticeSummary = ({ summary, onPracticeAgain, onDone }: PracticeSummaryProps) => {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const hasPractice = summary.practiced > 0;

  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">
        {t("practice.summaryTitle")}
      </Text>

      {hasPractice ? (
        <View style={styles.card}>
          <Text style={styles.label}>{t("practice.average")}</Text>
          <View style={styles.scoreRow}>
            <Text style={styles.score}>{summary.average}%</Text>
          </View>
          <Text style={styles.sub}>
            {t("practice.practicedCount", { count: summary.practiced, total: summary.total })}
          </Text>
        </View>
      ) : (
        <Text style={styles.sub}>{t("practice.nothingPracticed")}</Text>
      )}

      {hasPractice ? (
        <View style={styles.card}>
          <Text style={styles.label}>{t("practice.missedTitle")}</Text>
          {summary.missedWords.length === 0 ? (
            <Text style={styles.sub}>{t("practice.noMissed")}</Text>
          ) : (
            summary.missedWords.map((m) => (
              <View key={m.word} style={styles.missedRow}>
                <Text style={[styles.missedWord, { color: colors.error }]}>{m.word}</Text>
                <Text style={styles.missedCount}>
                  {t("practice.missedTimes", { count: m.count })}
                </Text>
              </View>
            ))
          )}
        </View>
      ) : null}

      <View style={styles.actions}>
        {hasPractice ? (
          <Button
            title={t("practice.practiceAgain")}
            icon="refresh"
            style={styles.flatButton}
            onPress={onPracticeAgain}
          />
        ) : null}
        <Button title={t("practice.done")} variant="outline" onPress={onDone} />
      </View>
    </View>
  );
};

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: {
      width: "100%",
      gap: 16,
    },
    title: {
      color: colors.text,
      fontSize: 26,
      fontWeight: "800",
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
      gap: 8,
    },
    label: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: "600",
      textTransform: "uppercase",
      letterSpacing: 1,
    },
    scoreRow: {
      flexDirection: "row",
      alignItems: "baseline",
      gap: 6,
    },
    score: {
      color: colors.text,
      fontSize: 48,
      fontWeight: "800",
    },
    sub: {
      color: colors.textSecondary,
      fontSize: 15,
    },
    missedRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      minHeight: 36,
    },
    missedWord: {
      fontSize: 18,
      fontWeight: "800",
      textDecorationLine: "underline",
    },
    missedCount: {
      color: colors.textSecondary,
      fontSize: 14,
    },
    flatButton: {
      shadowOpacity: 0,
      elevation: 0,
    },
    actions: {
      gap: 12,
      marginTop: 8,
    },
  });

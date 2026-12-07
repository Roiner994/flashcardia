import { formatTime, GameId } from "@components/games/gameLogic";
import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { GameResultData } from "@hooks/useGameSession";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

interface GameSummaryProps {
  game: GameId;
  result: GameResultData;
  onPlayAgain: () => void;
  onOtherGames: () => void;
}

export const GameSummary = ({ game, result, onPlayAgain, onOtherGames }: GameSummaryProps) => {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">{t("games.summary.title")}</Text>

      <View style={styles.card}>
        <Text style={styles.label}>{t(`games.${game}.name`)}</Text>
        <Text style={styles.score}>{t("games.summary.score", { score: result.score, total: result.total })}</Text>
        <Text style={styles.sub}>{t(game === "pairs" ? "games.summary.scorePairs" : "games.summary.scoreRounds")}</Text>
        <View style={styles.statsRow}>
          <Text style={styles.stat}>{t("games.summary.time", { time: formatTime(result.durationMs) })}</Text>
          {game === "pairs" ? (
            <Text style={styles.stat}>{t("games.summary.errors", { count: result.errors })}</Text>
          ) : null}
        </View>
        {result.isRecord ? (
          <View style={styles.record} accessibilityLiveRegion="polite">
            <Ionicons name="trophy" size={20} color={colors.warning} />
            <Text style={styles.recordText}>{t("games.summary.newRecord")}</Text>
          </View>
        ) : null}
        {!result.loggedIn ? <Text style={styles.sub}>{t("games.loginHint")}</Text> : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>{t("games.summary.missedTitle")}</Text>
        {result.missed.length === 0 ? (
          <Text style={styles.sub}>{t("games.summary.noMissed")}</Text>
        ) : (
          result.missed.map((m) => (
            <View key={m.word} style={styles.missedRow}>
              <Text style={styles.missedWord}>{m.word}</Text>
              <Text style={styles.missedMeaning}>{m.meaning}</Text>
            </View>
          ))
        )}
      </View>

      <View style={styles.actions}>
        <Button title={t("games.summary.playAgain")} icon="refresh" style={styles.flat} onPress={onPlayAgain} />
        <Button title={t("games.summary.otherGames")} variant="outline" onPress={onOtherGames} />
      </View>
    </View>
  );
};

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: { width: "100%", gap: 16 },
    title: { color: colors.text, fontSize: 26, fontWeight: "800" },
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
    score: { color: colors.text, fontSize: 44, fontWeight: "800" },
    sub: { color: colors.textSecondary, fontSize: 15, lineHeight: 22 },
    statsRow: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
    stat: { color: colors.text, fontSize: 16, fontWeight: "600" },
    record: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
    recordText: { color: colors.text, fontSize: 17, fontWeight: "800" },
    missedRow: { gap: 2, paddingVertical: 4 },
    missedWord: { color: colors.text, fontSize: 18, fontWeight: "800" },
    missedMeaning: { color: colors.textSecondary, fontSize: 15 },
    actions: { gap: 12, marginTop: 8 },
    flat: { shadowOpacity: 0, elevation: 0 },
  });

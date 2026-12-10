import { AnswerFeedback } from "@components/games/AnswerFeedback";
import { ChoiceRound } from "@components/games/gameLogic";
import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import * as Speech from "expo-speech";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface ChoiceGameProps {
  mode: "fill" | "listen";
  round: ChoiceRound;
  isLast: boolean;
  onAnswer: (correct: boolean) => void;
  onNext: () => void;
}

const speak = (text: string, slow: boolean) => {
  try {
    Speech.stop();
    Speech.speak(text, { language: "en-US", rate: slow ? 0.5 : 0.9 });
  } catch {
    // Sin voz disponible: el juego sigue (se puede ver la palabra al responder).
  }
};

export const ChoiceGame = ({ mode, round, isLast, onAnswer, onNext }: ChoiceGameProps) => {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [picked, setPicked] = useState<string | null>(null);

  // Cada ronda empieza limpia; en «listen» suena sola (si el navegador lo permite).
  useEffect(() => {
    setPicked(null);
    if (mode === "listen") speak(round.answer, false);
    return () => {
      Speech.stop();
    };
  }, [round, mode]);

  const choose = useCallback(
    (option: string) => {
      if (picked !== null) return;
      setPicked(option);
      onAnswer(option === round.answer);
    },
    [picked, round.answer, onAnswer]
  );

  const answered = picked !== null;
  const correct = picked === round.answer;

  const feedbackLines =
    mode === "fill"
      ? [round.full ?? "", round.meaning ? `${round.answer}: ${round.meaning}` : ""]
      : [round.meaning ? `${round.answer}: ${round.meaning}` : round.answer];

  return (
    <View style={styles.stack}>
      <Text style={styles.prompt} accessibilityRole="header">
        {t(mode === "fill" ? "games.fill.prompt" : "games.listen.prompt")}
      </Text>

      {mode === "fill" ? (
        <Text style={styles.sentence}>{answered ? round.full : round.blanked}</Text>
      ) : (
        <View style={styles.listenRow}>
          <Button
            title={t("games.listen.again")}
            icon="volume-high"
            size="lg"
            style={[styles.flat, styles.listenMain]}
            onPress={() => speak(round.answer, false)}
            accessibilityLabel={t("games.listen.again")}
          />
          <Button
            title={t("games.listen.slow")}
            icon="hourglass-outline"
            variant="outline"
            size="lg"
            style={[styles.flat, styles.listenSlow]}
            onPress={() => speak(round.answer, true)}
            accessibilityLabel={t("games.listen.slow")}
          />
        </View>
      )}

      <View style={styles.options}>
        {round.options.map((option) => {
          const isPicked = picked === option;
          const isAnswer = option === round.answer;
          const showRight = answered && isAnswer;
          const showWrong = answered && isPicked && !isAnswer;
          return (
            <TouchableOpacity
              key={option}
              style={[
                styles.option,
                showRight && { backgroundColor: colors.success + "22" },
                showWrong && { backgroundColor: colors.error + "22" },
                answered && !showRight && !showWrong && styles.optionDim,
              ]}
              onPress={() => choose(option)}
              disabled={answered}
              accessibilityRole="button"
              accessibilityLabel={option}
              accessibilityState={{ disabled: answered, selected: isPicked }}
            >
              <Text style={styles.optionText}>{option}</Text>
              {showRight ? <Ionicons name="checkmark-circle" size={22} color={colors.success} /> : null}
              {showWrong ? <Ionicons name="close-circle" size={22} color={colors.error} /> : null}
            </TouchableOpacity>
          );
        })}
      </View>

      {answered ? (
        <>
          <AnswerFeedback
            correct={correct}
            title={correct ? t("games.correct") : t("games.wrong", { answer: round.answer })}
            lines={feedbackLines.filter(Boolean)}
          />
          <Button
            title={isLast ? t("games.seeResult") : t("games.next")}
            icon="arrow-forward"
            iconPosition="right"
            style={[styles.flat, styles.full]}
            onPress={onNext}
          />
        </>
      ) : null}
    </View>
  );
};

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    stack: { width: "100%", gap: 16 },
    prompt: { color: colors.textSecondary, fontSize: 15, fontWeight: "600" },
    sentence: { color: colors.text, fontSize: 24, fontWeight: "700", lineHeight: 34 },
    listenRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
    listenMain: { flexGrow: 2, flexBasis: 200 },
    listenSlow: { flexGrow: 1, flexBasis: 120 },
    options: { gap: 10 },
    option: {
      minHeight: 56,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderRadius: 16,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    optionDim: { opacity: 0.55 },
    optionText: { flex: 1, color: colors.text, fontSize: 18, fontWeight: "600" },
    flat: { shadowOpacity: 0, elevation: 0 },
    full: { width: "100%" },
  });

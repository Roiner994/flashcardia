import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { ReadingQuestion } from "@services/ReadingsRepo";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface Props {
  questions: ReadingQuestion[];
}

export function ReadingQuiz({ questions }: Props) {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));

  const answered = answers.filter((a) => a !== null).length;
  const score = answers.filter((a, i) => a !== null && a === questions[i].answer_index).length;

  const choose = (q: number, option: number) => {
    setAnswers((prev) => (prev[q] !== null ? prev : prev.map((a, i) => (i === q ? option : a))));
  };

  return (
    <View style={styles.section}>
      <Text style={styles.title} accessibilityRole="header">
        {t("reading.quiz.title")}
      </Text>
      <Text style={styles.intro}>{t("reading.quiz.intro")}</Text>

      {questions.map((q, qi) => {
        const chosen = answers[qi];
        const done = chosen !== null;
        return (
          <View key={qi} style={styles.question}>
            <Text style={styles.qLabel}>{t("reading.quiz.question", { n: qi + 1, total: questions.length })}</Text>
            <Text style={styles.qText}>{q.question}</Text>
            <View style={styles.options}>
              {q.options.map((option, oi) => {
                const isChosen = chosen === oi;
                const isAnswer = q.answer_index === oi;
                const wrong = done && isChosen && !isAnswer;
                const right = done && isAnswer;
                const status = right
                  ? t("reading.quiz.correct")
                  : wrong
                    ? t("reading.quiz.incorrect")
                    : "";
                return (
                  <TouchableOpacity
                    key={oi}
                    style={[styles.option, isChosen && styles.optionChosen]}
                    onPress={() => choose(qi, oi)}
                    disabled={done}
                    accessibilityRole="button"
                    accessibilityLabel={status ? `${option}. ${status}` : option}
                    accessibilityState={{ selected: isChosen, disabled: done }}
                  >
                    <Text style={styles.optionText}>{option}</Text>
                    {right ? (
                      <View style={styles.badge}>
                        <Ionicons name="checkmark-circle" size={20} color={colors.success} />
                        <Text style={styles.badgeText}>{t("reading.quiz.correct")}</Text>
                      </View>
                    ) : wrong ? (
                      <View style={styles.badge}>
                        <Ionicons name="close-circle" size={20} color={colors.error} />
                        <Text style={styles.badgeText}>{t("reading.quiz.incorrect")}</Text>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
            {done && chosen !== q.answer_index ? (
              <Text style={styles.answerWas} accessibilityLiveRegion="polite">
                {t("reading.quiz.answerWas", { answer: q.options[q.answer_index] })}
              </Text>
            ) : null}
          </View>
        );
      })}

      {answered === questions.length ? (
        <View style={styles.result} accessibilityLiveRegion="polite">
          <Text style={styles.resultText}>
            {t("reading.quiz.result", { score, total: questions.length })}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    section: {
      gap: 16,
      paddingTop: 16,
    },
    title: {
      color: colors.text,
      fontSize: 22,
      fontWeight: "800",
    },
    intro: {
      color: colors.textSecondary,
      fontSize: 15,
      marginTop: -8,
    },
    question: {
      gap: 8,
    },
    qLabel: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: "600",
    },
    qText: {
      color: colors.text,
      fontSize: 17,
      fontWeight: "700",
      lineHeight: 24,
    },
    options: {
      gap: 8,
    },
    option: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    optionChosen: {
      backgroundColor: colors.background,
    },
    optionText: {
      flex: 1,
      color: colors.text,
      fontSize: 16,
      lineHeight: 22,
    },
    badge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    badgeText: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "700",
    },
    answerWas: {
      color: colors.textSecondary,
      fontSize: 14,
    },
    result: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 16,
      alignItems: "center",
    },
    resultText: {
      color: colors.text,
      fontSize: 20,
      fontWeight: "800",
    },
  });

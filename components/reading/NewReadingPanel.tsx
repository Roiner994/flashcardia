import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { LEVELS, MAX_TOPIC } from "@hooks/useReadingList";
import { useTheme } from "@hooks/useThemeColor";
import { ReadingLevel } from "@services/ReadingsRepo";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

interface Props {
  level: ReadingLevel;
  onLevel: (level: ReadingLevel) => void;
  cardCount: number;
  wordsToUse: number;
  creating: boolean;
  onCreate: (topic: string) => void;
}

export function NewReadingPanel({ level, onLevel, cardCount, wordsToUse, creating, onCreate }: Props) {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [topic, setTopic] = useState("");

  if (cardCount === 0) {
    return (
      <View style={styles.panel}>
        <Text style={styles.noCardsTitle} accessibilityRole="header">
          {t("reading.noCardsTitle")}
        </Text>
        <Text style={styles.hint}>{t("reading.noCardsBody")}</Text>
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <Text style={styles.label}>{t("reading.level")}</Text>
      <View style={styles.levels} accessibilityRole="radiogroup">
        {LEVELS.map((item) => {
          const selected = item === level;
          return (
            <TouchableOpacity
              key={item}
              style={[styles.levelButton, selected && styles.levelButtonSelected]}
              onPress={() => onLevel(item)}
              disabled={creating}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${item}. ${t(`reading.levels.${item}.hint`)}`}
            >
              <Text style={[styles.levelText, selected && styles.levelTextSelected]}>{item}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={styles.hint}>{t(`reading.levels.${level}.hint`)}</Text>

      <Text style={styles.label}>{t("reading.topicLabel")}</Text>
      <TextInput
        style={styles.input}
        value={topic}
        onChangeText={setTopic}
        maxLength={MAX_TOPIC}
        editable={!creating}
        placeholder={t("reading.topicPlaceholder")}
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={t("reading.topicLabel")}
        returnKeyType="done"
      />
      <Text style={styles.hint}>{t("reading.usesWords", { count: wordsToUse })}</Text>

      <Button
        title={t("reading.createReading")}
        icon="sparkles-outline"
        loading={creating}
        style={styles.flat}
        onPress={() => onCreate(topic)}
      />
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    panel: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 10,
    },
    label: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "700",
      marginTop: 4,
    },
    levels: {
      flexDirection: "row",
      gap: 8,
    },
    levelButton: {
      flex: 1,
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    levelButtonSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    levelText: {
      color: colors.text,
      fontSize: 16,
      fontWeight: "700",
    },
    levelTextSelected: {
      color: colors.white,
    },
    hint: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    input: {
      minHeight: 48,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      color: colors.text,
      paddingHorizontal: 14,
      fontSize: 16,
    },
    noCardsTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: "700",
    },
    flat: {
      marginTop: 6,
      shadowOpacity: 0,
      elevation: 0,
    },
  });

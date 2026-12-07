import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import React, { useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface Props {
  word: string;
  meaning: string;
  sentence: string;
  checked: boolean;
  onToggle: () => void;
}

export function SuggestionRow({ word, meaning, sentence, checked, onToggle }: Props) {
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onToggle}
      activeOpacity={0.7}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={`${word}, ${meaning}`}
    >
      <View style={[styles.box, checked && styles.boxChecked]}>
        {checked ? <Ionicons name="checkmark" size={18} color={colors.white} /> : null}
      </View>
      <View style={styles.texts}>
        <View style={styles.titleLine}>
          <Text style={styles.word}>{word}</Text>
          {meaning ? <Text style={styles.meaning}>{meaning}</Text> : null}
        </View>
        {sentence ? <Text style={styles.sentence}>{sentence}</Text> : null}
      </View>
    </TouchableOpacity>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 14,
      minHeight: 56,
      paddingVertical: 12,
      paddingHorizontal: 16,
    },
    box: {
      width: 26,
      height: 26,
      marginTop: 1,
      borderRadius: 8,
      borderWidth: 2,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    boxChecked: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    texts: {
      flex: 1,
      gap: 4,
    },
    titleLine: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "baseline",
      columnGap: 10,
    },
    word: {
      color: colors.text,
      fontSize: 17,
      fontWeight: "700",
    },
    meaning: {
      color: colors.text,
      fontSize: 16,
    },
    sentence: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
  });

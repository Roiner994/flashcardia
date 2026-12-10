import { PairItem, PairsSetup } from "@components/games/gameLogic";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

const WRONG_MS = 700;

interface PairsGameProps {
  setup: PairsSetup;
  onAttempt: (correct: boolean, firstTry: boolean, missed: { word: string; meaning: string }[]) => void;
  onFinished: () => void;
}

export const PairsGame = ({ setup, onAttempt, onFinished }: PairsGameProps) => {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [left, setLeft] = useState<string | null>(null);
  const [right, setRight] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<{ left: string; right: string } | null>(null);
  const [errors, setErrors] = useState(0);
  const missedIds = useRef<Set<string>>(new Set());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setLeft(null);
    setRight(null);
    setMatched(new Set());
    setWrong(null);
    setErrors(0);
    missedIds.current = new Set();
  }, [setup]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  const total = setup.left.length;

  const evaluate = (leftId: string, rightId: string) => {
    const byId = (id: string): PairItem | undefined => setup.left.find((p) => p.cardId === id);
    if (leftId === rightId) {
      const firstTry = !missedIds.current.has(leftId);
      onAttempt(true, firstTry, []);
      const next = new Set(matched);
      next.add(leftId);
      setMatched(next);
      setLeft(null);
      setRight(null);
      if (next.size === total) onFinished();
      return;
    }
    missedIds.current.add(leftId);
    missedIds.current.add(rightId);
    const missed = [byId(leftId), byId(rightId)]
      .filter((p): p is PairItem => p !== undefined)
      .map((p) => ({ word: p.word, meaning: p.meaning }));
    onAttempt(false, false, missed);
    setErrors((e) => e + 1);
    setWrong({ left: leftId, right: rightId });
    timer.current = setTimeout(() => {
      setWrong(null);
      setLeft(null);
      setRight(null);
    }, WRONG_MS);
  };

  const pickLeft = (id: string) => {
    if (wrong || matched.has(id)) return;
    const nextLeft = left === id ? null : id;
    setLeft(nextLeft);
    if (nextLeft && right) evaluate(nextLeft, right);
  };
  const pickRight = (id: string) => {
    if (wrong || matched.has(id)) return;
    const nextRight = right === id ? null : id;
    setRight(nextRight);
    if (nextRight && left) evaluate(left, nextRight);
  };

  const renderItem = (item: PairItem, side: "left" | "right") => {
    const id = item.cardId;
    const done = matched.has(id);
    const selected = side === "left" ? left === id : right === id;
    const isWrong = wrong !== null && (side === "left" ? wrong.left === id : wrong.right === id);
    const label = side === "left" ? item.word : item.meaning;
    return (
      <TouchableOpacity
        key={`${side}-${id}`}
        style={[
          styles.item,
          selected && { backgroundColor: colors.primary },
          isWrong && { backgroundColor: colors.error + "22" },
          done && styles.itemDone,
        ]}
        onPress={() => (side === "left" ? pickLeft(id) : pickRight(id))}
        disabled={done}
        accessibilityRole="button"
        accessibilityLabel={done ? t("games.pairs.matchedLabel", { text: label }) : label}
        accessibilityState={{ disabled: done, selected }}
      >
        <Text style={[styles.itemText, selected && { color: colors.white }]}>{label}</Text>
        {done ? <Ionicons name="checkmark-circle" size={20} color={colors.success} /> : null}
        {isWrong ? <Ionicons name="close-circle" size={20} color={colors.error} /> : null}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.stack}>
      <Text style={styles.prompt} accessibilityRole="header">{t("games.pairs.prompt")}</Text>
      <View style={styles.columns}>
        <View style={styles.column}>
          <Text style={styles.columnTitle}>{t("games.pairs.english")}</Text>
          {setup.left.map((p) => renderItem(p, "left"))}
        </View>
        <View style={styles.column}>
          <Text style={styles.columnTitle}>{t("games.pairs.spanish")}</Text>
          {setup.right.map((p) => renderItem(p, "right"))}
        </View>
      </View>
      <View style={styles.status} accessibilityLiveRegion="polite">
        {wrong ? (
          <>
            <Ionicons name="close-circle" size={20} color={colors.error} />
            <Text style={[styles.statusText, { color: colors.error }]}>{t("games.pairs.notAMatch")}</Text>
          </>
        ) : (
          <Text style={styles.statusText}>{t("games.pairs.errors", { count: errors })}</Text>
        )}
      </View>
    </View>
  );
};

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    stack: { width: "100%", gap: 16 },
    prompt: { color: colors.textSecondary, fontSize: 15, fontWeight: "600" },
    columns: { flexDirection: "row", gap: 12 },
    column: { flex: 1, gap: 10 },
    columnTitle: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: "600",
      textTransform: "uppercase",
      letterSpacing: 1,
    },
    item: {
      minHeight: 56,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 14,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    itemDone: { opacity: 0.5 },
    itemText: { flexShrink: 1, color: colors.text, fontSize: 16, fontWeight: "600" },
    status: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 28 },
    statusText: { color: colors.textSecondary, fontSize: 15, fontWeight: "600" },
  });

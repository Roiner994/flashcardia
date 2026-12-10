import { AnswerFeedback } from "@components/games/AnswerFeedback";
import { checkOrder, OrderRound, OrderTile } from "@components/games/gameLogic";
import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface OrderGameProps {
  round: OrderRound;
  isLast: boolean;
  onAnswer: (correct: boolean) => void;
  onNext: () => void;
}

export const OrderGame = ({ round, isLast, onAnswer, onNext }: OrderGameProps) => {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [placed, setPlaced] = useState<OrderTile[]>([]);
  const [checked, setChecked] = useState<boolean | null>(null);

  useEffect(() => {
    setPlaced([]);
    setChecked(null);
  }, [round]);

  const placedIds = new Set(placed.map((p) => p.id));
  const remaining = round.tiles.filter((tile) => !placedIds.has(tile.id));
  const complete = remaining.length === 0;
  const locked = checked !== null;

  const place = (tile: OrderTile) => {
    if (locked) return;
    setPlaced((p) => [...p, tile]);
  };
  const unplace = (tile: OrderTile) => {
    if (locked) return;
    setPlaced((p) => p.filter((x) => x.id !== tile.id));
  };
  const check = () => {
    const ok = checkOrder(placed.map((p) => p.text), round.sentence);
    setChecked(ok);
    onAnswer(ok);
  };

  const renderTile = (tile: OrderTile, onPress: () => void, inAnswer: boolean) => (
    <TouchableOpacity
      key={`${inAnswer ? "a" : "p"}-${tile.id}`}
      style={[styles.tile, inAnswer && styles.tilePlaced]}
      onPress={onPress}
      disabled={locked}
      accessibilityRole="button"
      accessibilityLabel={
        inAnswer ? t("games.order.removeTile", { word: tile.text }) : t("games.order.addTile", { word: tile.text })
      }
      accessibilityState={{ disabled: locked }}
    >
      <Text style={styles.tileText}>{tile.text}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.stack}>
      <Text style={styles.prompt} accessibilityRole="header">{t("games.order.prompt")}</Text>
      {round.meaning ? (
        <Text style={styles.hint}>{t("games.order.hint", { word: round.word, meaning: round.meaning })}</Text>
      ) : null}

      <View style={styles.answerArea} accessibilityLabel={t("games.order.answerArea")}>
        {placed.length === 0 ? (
          <Text style={styles.placeholder}>{t("games.order.placeholder")}</Text>
        ) : (
          <View style={styles.tiles}>{placed.map((tile) => renderTile(tile, () => unplace(tile), true))}</View>
        )}
      </View>

      <View style={styles.tiles}>{remaining.map((tile) => renderTile(tile, () => place(tile), false))}</View>

      {checked === null ? (
        <Button
          title={t("games.order.check")}
          icon="checkmark"
          disabled={!complete}
          style={[styles.flat, styles.full]}
          onPress={check}
          accessibilityState={{ disabled: !complete }}
        />
      ) : (
        <>
          <AnswerFeedback
            correct={checked}
            title={checked ? t("games.correct") : t("games.order.wrongTitle")}
            lines={[t("games.order.correctSentence", { sentence: round.sentence })]}
          />
          <Button
            title={isLast ? t("games.seeResult") : t("games.next")}
            icon="arrow-forward"
            iconPosition="right"
            style={[styles.flat, styles.full]}
            onPress={onNext}
          />
        </>
      )}
    </View>
  );
};

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    stack: { width: "100%", gap: 16 },
    prompt: { color: colors.textSecondary, fontSize: 15, fontWeight: "600" },
    hint: { color: colors.text, fontSize: 18, fontWeight: "600", lineHeight: 26 },
    answerArea: {
      minHeight: 88,
      justifyContent: "center",
      padding: 12,
      borderRadius: 16,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    placeholder: { color: colors.textSecondary, fontSize: 15, textAlign: "center" },
    tiles: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    tile: {
      minHeight: 44,
      minWidth: 44,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    tilePlaced: { backgroundColor: colors.background },
    tileText: { color: colors.text, fontSize: 17, fontWeight: "600" },
    flat: { shadowOpacity: 0, elevation: 0 },
    full: { width: "100%" },
  });

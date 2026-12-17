import { ChoiceGame } from "@components/games/ChoiceGame";
import { GameMessage } from "@components/games/GameMessage";
import { formatTime, isGameId } from "@components/games/gameLogic";
import { GameSummary } from "@components/games/GameSummary";
import { OrderGame } from "@components/games/OrderGame";
import { PairsGame } from "@components/games/PairsGame";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useGameSession } from "@hooks/useGameSession";
import { useTheme } from "@hooks/useThemeColor";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function GameScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { deckId, game } = useLocalSearchParams<{ deckId: string; game: string }>();
  const s = useGameSession(deckId, game);

  const gameId = isGameId(game) ? game : null;
  const goList = () => router.replace(`/games/${deckId}` as never);
  const goDeck = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/decks" as never));

  const renderBody = () => {
    if (s.loadState === "loading") {
      return (
        <View style={styles.center} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.centerText}>{t("games.loading")}</Text>
        </View>
      );
    }
    if (s.loadState === "invalid_game") {
      return (
        <GameMessage
          title={t("games.invalidTitle")}
          body={t("games.invalidBody")}
          actions={[{ label: t("games.otherGames"), onPress: goList }]}
        />
      );
    }
    if (s.loadState === "not_enough") {
      return (
        <GameMessage
          title={t("games.notEnoughGameTitle")}
          body={t("games.notEnoughGameBody")}
          actions={[
            { label: t("games.otherGames"), onPress: goList },
            { label: t("games.backToDeck"), onPress: goDeck, outline: true },
          ]}
        />
      );
    }
    if (s.loadState === "error" || !s.setup || !gameId) {
      return (
        <GameMessage
          title={t("games.errorTitle")}
          body={t("games.errorBody")}
          actions={[{ label: t("games.otherGames"), onPress: goList }]}
        />
      );
    }
    if (s.result) {
      return (
        <GameSummary game={gameId} result={s.result} onPlayAgain={s.playAgain} onOtherGames={goList} />
      );
    }
    if (s.setup.game === "pairs") {
      return (
        <PairsGame
          key={s.round}
          setup={s.setup.pairs}
          onAttempt={s.pairAttempt}
          onFinished={s.pairsFinished}
        />
      );
    }
    const current = s.setup.rounds[s.index];
    if (!current) return null;
    const missedItem = (word: string, meaning: string) => ({ word, meaning });
    if (s.setup.game === "order") {
      const round = s.setup.rounds[s.index];
      return (
        <OrderGame
          key={`${s.round}-${s.index}`}
          round={round}
          isLast={s.isLast}
          onAnswer={(ok) => s.answer(ok, missedItem(round.word, round.meaning))}
          onNext={s.next}
        />
      );
    }
    const round = s.setup.rounds[s.index];
    return (
      <ChoiceGame
        key={`${s.round}-${s.index}`}
        mode={s.setup.game}
        round={round}
        isLast={s.isLast}
        onAnswer={(ok) => s.answer(ok, missedItem(round.answer, round.meaning))}
        onNext={s.next}
      />
    );
  };

  const playing = s.loadState === "ready" && s.setup !== null && s.result === null;

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={goList}
          accessibilityRole="button"
          accessibilityLabel={t("games.close")}
        >
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1} accessibilityRole="header">
          {gameId ? t(`games.${gameId}.name`) : t("games.title")}
        </Text>
        <View style={styles.headerMeta}>
          {playing ? (
            <>
              <Text style={styles.progress}>
                {t("games.progress", { current: s.progressCurrent, total: s.totalRounds })}
              </Text>
              <Text
                style={styles.timer}
                accessibilityLabel={`${t("games.timeLabel")} ${formatTime(s.elapsedMs)}`}
              >
                {formatTime(s.elapsedMs)}
              </Text>
            </>
          ) : null}
        </View>
      </View>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.column}>{renderBody()}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    headerTitle: {
      flex: 1,
      color: colors.text,
      fontSize: 17,
      fontWeight: "700",
      textAlign: "center",
    },
    headerMeta: { minWidth: 64, alignItems: "flex-end", paddingRight: 8 },
    progress: { color: colors.textSecondary, fontSize: 14, fontWeight: "600" },
    timer: { color: colors.textSecondary, fontSize: 13, fontVariant: ["tabular-nums"] },
    scrollContent: { flexGrow: 1, alignItems: "center", paddingHorizontal: 20, paddingBottom: 40 },
    column: { width: "100%", maxWidth: 560 },
    center: { alignItems: "center", justifyContent: "center", gap: 12, paddingVertical: 40 },
    centerText: { color: colors.textSecondary, fontSize: 15 },
  });

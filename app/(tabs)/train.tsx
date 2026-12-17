import { ChallengeSetupSheet } from "@components/challenge/ChallengeSetupSheet";
import { ALL_DECKS_CHOICE, DeckPickerSheet } from "@components/menu/DeckPickerSheet";
import { MenuGroup, MenuRow } from "@components/menu/MenuRow";
import { PRACTICE_MODES, PracticeMode } from "@components/menu/practiceModes";
import { useSessionGate } from "@components/menu/useSessionGate";
import { CENTERED_COLUMN } from "@constants/AppConstants";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { selectDueCards } from "@store/slices/createCardsSlice";
import { useStore } from "@store/useStore";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Picker = "selector" | PracticeMode["key"] | null;

export default function PracticeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { guard, alert } = useSessionGate();
  const { decks, allCards, loadDecks, loadAllCards, dailyNewLimit } = useStore();
  const [selected, setSelected] = useState<string>(ALL_DECKS_CHOICE);
  const [picker, setPicker] = useState<Picker>(null);
  const [challengeDeckId, setChallengeDeckId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    loadDecks();
    loadAllCards();
  }, []);

  // /challenge (dirección vieja) llega con mode=challenge: abre la elección de mazo del Reto.
  useEffect(() => {
    if (params.mode === "challenge") setPicker("challenge");
  }, [params.mode]);

  const selectedDeck = decks.find((d) => d.id === selected);
  const scopeAll = !selectedDeck;

  const pendingCount = useMemo(() => {
    const scope = scopeAll ? decks : decks.filter((d) => d.id === selected);
    return scope.reduce(
      (sum, deck) =>
        sum + selectDueCards(allCards.filter((c) => c.deck_id === deck.id), deck.daily_new_limit ?? dailyNewLimit).length,
      0,
    );
  }, [decks, allCards, selected, scopeAll, dailyNewLimit]);

  const run = (mode: PracticeMode["key"], deckId: string | null) => {
    setNotice(null);
    switch (mode) {
      case "review":
        if (pendingCount === 0 && deckId === null) return setNotice(t("menu.today.nothingDue"));
        return router.push(`/review/${deckId ?? "all"}` as never);
      case "dictation":
        return router.push("/watch/youtube?dictation=1" as never);
      case "games":
        return router.push(`/games/${deckId}` as never);
      case "challenge":
        return setChallengeDeckId(deckId);
      case "pronunciation": {
        if (!allCards.some((c) => c.deck_id === deckId)) return setNotice(t("deck.noCardsAlertBody"));
        return guard(() => router.push(`/practice/${deckId}` as never), "practice.loginRequired");
      }
    }
  };

  const onMode = (mode: PracticeMode) => {
    if (mode.singleDeck && scopeAll) return setPicker(mode.key);
    run(mode.key, mode.key === "review" && scopeAll ? null : selectedDeck?.id ?? null);
  };

  const modeKey = picker && picker !== "selector" ? picker : null;
  const challengeDeck = decks.find((d) => d.id === challengeDeckId);

  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.column}>
          <Text style={styles.title}>{t("menu.practice.title")}</Text>

          <TouchableOpacity style={styles.selector} onPress={() => setPicker("selector")} accessibilityRole="button" testID="practice-deck-selector">
            <Text style={styles.selectorLabel}>{t("menu.practice.with")}</Text>
            <Text style={styles.selectorValue} numberOfLines={1}>
              {selectedDeck ? selectedDeck.title : t("menu.practice.allDecks")}
            </Text>
            <Ionicons name="chevron-down" size={18} color={colors.icon} />
          </TouchableOpacity>

          {notice ? <Text style={styles.notice} accessibilityLiveRegion="polite">{notice}</Text> : null}

          <MenuGroup>
            {PRACTICE_MODES.map((mode) => (
              <MenuRow
                key={mode.key}
                icon={mode.icon}
                title={t(mode.titleKey)}
                body={mode.key === "dictation" ? t("menu.practice.dictationBody") : undefined}
                tag={mode.key === "review" ? t("menu.practice.pending", { count: pendingCount }) : undefined}
                onPress={() => onMode(mode)}
                testID={mode.testID}
              />
            ))}
          </MenuGroup>
        </View>
      </ScrollView>

      <DeckPickerSheet
        visible={picker !== null}
        onClose={() => setPicker(null)}
        allowAll={picker === "selector"}
        highlightId={selectedDeck?.id}
        onPick={(deckId) => {
          const mode = modeKey;
          setPicker(null);
          if (mode) run(mode, deckId);
          else setSelected(deckId);
        }}
      />
      {challengeDeck ? (
        <ChallengeSetupSheet visible onClose={() => setChallengeDeckId(null)} deck={challengeDeck} />
      ) : null}
      {alert}
    </SafeAreaView>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { padding: 20, paddingBottom: 40 },
    column: { ...CENTERED_COLUMN },
    title: { color: colors.text, fontSize: 28, fontWeight: "800", marginTop: 8, marginBottom: 16 },
    selector: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 52, paddingHorizontal: 16, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: 20 },
    selectorLabel: { color: colors.textSecondary, fontSize: 15 },
    selectorValue: { flex: 1, color: colors.text, fontSize: 16, fontWeight: "700" },
    notice: { color: colors.textSecondary, fontSize: 14, marginBottom: 12 },
  });

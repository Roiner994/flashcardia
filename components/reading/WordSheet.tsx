import { LimitReachedActions } from "@components/ai/LimitReachedActions";
import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { AddState, LookupErrorCode, LookupPhase } from "@hooks/useReader";
import { useTheme } from "@hooks/useThemeColor";
import { WordDefinition } from "@services/DictionaryService";
import { Deck } from "@types";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const ERROR_KEYS: Record<LookupErrorCode, string> = {
  daily_limit: "dailyLimit",
  user_key_failed: "unknown",
  network: "network",
  not_logged_in: "notLoggedIn",
  unknown: "unknown",
};

interface Props {
  word: string;
  phase: LookupPhase;
  definition: WordDefinition | null;
  errorCode: LookupErrorCode | null;
  inDeck: boolean;
  addState: AddState;
  needsDeckPick: boolean;
  decks: Deck[];
  deckId: string | null;
  onPickDeck: (id: string) => void;
  onListen: () => void;
  onOpenAi: () => void;
  onAdd: () => void;
  onRetry: () => void;
  onLogin: () => void;
  onClose: () => void;
  /** Phrasal verb o modismo de la frase donde apareció la palabra (acompañante y YouTube). */
  phrase?: { text: string; state: AddState; onAdd: () => void } | null;
  /** Libros: ofrece crear un mazo nuevo («Libro: <título>») como primera opción al elegir mazo. */
  newDeckLabel?: string;
  onPickNewDeck?: () => void;
}

export function WordSheet({
  word,
  phase,
  definition,
  errorCode,
  inDeck,
  addState,
  needsDeckPick,
  decks,
  deckId,
  onPickDeck,
  onListen,
  onAdd,
  onRetry,
  onLogin,
  onOpenAi,
  onClose,
  phrase,
  newDeckLabel,
  onPickNewDeck,
}: Props) {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const shownWord = definition?.word ?? word;

  const renderAdd = () => {
    if (!definition) return null;
    if (needsDeckPick && !deckId) {
      return (
        <View style={styles.block}>
          <Text style={styles.label}>{decks.length > 0 || onPickNewDeck ? t("reading.sheet.pickDeck") : t("reading.sheet.noDecks")}</Text>
          <View style={styles.chips}>
            {onPickNewDeck ? (
              <TouchableOpacity
                style={styles.chip}
                onPress={onPickNewDeck}
                accessibilityRole="button"
                accessibilityLabel={newDeckLabel}
              >
                <Text style={styles.chipText} numberOfLines={1}>
                  + {newDeckLabel}
                </Text>
              </TouchableOpacity>
            ) : null}
            {decks.map((deck) => (
              <TouchableOpacity
                key={deck.id}
                style={styles.chip}
                onPress={() => onPickDeck(deck.id)}
                accessibilityRole="button"
                accessibilityLabel={deck.title}
              >
                <Text style={styles.chipText} numberOfLines={1}>
                  {deck.title}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      );
    }
    if (addState === "added") {
      return (
        <View style={styles.statusRow} accessibilityLiveRegion="polite">
          <Ionicons name="checkmark-circle" size={22} color={colors.success} />
          <Text style={styles.statusText}>{t("reading.sheet.added")}</Text>
        </View>
      );
    }
    if (inDeck) {
      return (
        <View style={styles.statusRow} accessibilityLiveRegion="polite">
          <Ionicons name="checkmark-circle-outline" size={22} color={colors.textSecondary} />
          <Text style={styles.statusText}>{t("reading.sheet.inDeck")}</Text>
        </View>
      );
    }
    return (
      <View style={styles.block}>
        <Button
          title={addState === "adding" ? t("reading.sheet.adding") : t("reading.sheet.add")}
          icon="add-circle-outline"
          loading={addState === "adding"}
          style={styles.flat}
          onPress={onAdd}
        />
        {addState === "error" ? (
          <Text style={styles.errorText} accessibilityLiveRegion="assertive">
            {t("reading.sheet.addError")}
          </Text>
        ) : null}
      </View>
    );
  };

  const renderContent = () => {
    if (phase === "loading") {
      return (
        <View style={styles.loading} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.loadingText}>{t("reading.sheet.searching")}</Text>
        </View>
      );
    }
    if (phase === "error") {
      const key = ERROR_KEYS[errorCode ?? "unknown"];
      return (
        <View style={styles.block} accessibilityLiveRegion="assertive">
          <View style={styles.statusRow}>
            <Ionicons name="alert-circle-outline" size={22} color={colors.error} />
            <Text style={styles.errorTitle}>{errorCode === "user_key_failed" ? t("ai.keyFailed.title") : t(`reading.sheet.errors.${key}.title`)}</Text>
          </View>
          <Text style={styles.body}>{errorCode === "user_key_failed" ? t("ai.keyFailed.body") : t(`reading.sheet.errors.${key}.body`)}</Text>
          {errorCode === "not_logged_in" ? (
            <Button title={t("reading.sheet.goLogin")} style={styles.flat} onPress={onLogin} />
          ) : errorCode === "user_key_failed" ? (
            <LimitReachedActions kind="key" onPress={onOpenAi} />
          ) : errorCode !== "daily_limit" ? (
            <Button title={t("reading.sheet.retry")} icon="refresh" style={styles.flat} onPress={onRetry} />
          ) : (
            <LimitReachedActions kind="limit" onPress={onOpenAi} />
          )}
        </View>
      );
    }
    if (!definition) return null;
    return (
      <View style={styles.block}>
        {definition.spanish_meaning ? (
          <View style={styles.field}>
            <Text style={styles.label}>{t("reading.sheet.meaningLabel")}</Text>
            <Text style={styles.meaning}>{definition.spanish_meaning}</Text>
          </View>
        ) : null}
        {definition.definition ? (
          <View style={styles.field}>
            <Text style={styles.label}>{t("reading.sheet.definitionLabel")}</Text>
            <Text style={styles.body}>
              {definition.part_of_speech ? `(${definition.part_of_speech}) ` : ""}
              {definition.definition}
            </Text>
          </View>
        ) : null}
        {renderAdd()}
        {phrase ? (
          <View style={styles.block}>
            <Text style={styles.label}>{t("watch.phraseOffer", { phrase: phrase.text })}</Text>
            {phrase.state === "added" ? (
              <View style={styles.statusRow} accessibilityLiveRegion="polite">
                <Ionicons name="checkmark-circle" size={22} color={colors.success} />
                <Text style={styles.statusText}>{t("watch.phraseSaved")}</Text>
              </View>
            ) : (
              <Button
                title={phrase.state === "adding" ? t("reading.sheet.adding") : t("watch.savePhrase", { phrase: phrase.text })}
                icon="chatbubble-ellipses-outline"
                variant="outline"
                loading={phrase.state === "adding"}
                style={styles.flat}
                onPress={phrase.onAdd}
              />
            )}
            {phrase.state === "error" ? <Text style={styles.errorText}>{t("reading.sheet.addError")}</Text> : null}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.wrap}>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.column}>
          <View style={styles.top}>
            <View style={styles.wordBox}>
              <Text style={styles.word} numberOfLines={2} accessibilityRole="header">
                {shownWord}
              </Text>
              {definition?.phonetic ? <Text style={styles.phonetic}>{`/${definition.phonetic}/`}</Text> : null}
            </View>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={onListen}
              accessibilityRole="button"
              accessibilityLabel={t("reading.sheet.listenLabel", { word: shownWord })}
            >
              <Ionicons name="volume-high" size={24} color={colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t("reading.sheet.close")}
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>
          {renderContent()}
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    wrap: {
      maxHeight: 520,
      paddingBottom: 12,
    },
    column: {
      width: "100%",
      maxWidth: 680,
      alignSelf: "center",
      gap: 16,
    },
    top: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    wordBox: {
      flex: 1,
      gap: 2,
    },
    word: {
      color: colors.text,
      fontSize: 26,
      fontWeight: "800",
    },
    phonetic: {
      color: colors.textSecondary,
      fontSize: 16,
    },
    iconButton: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    block: {
      gap: 14,
    },
    field: {
      gap: 4,
    },
    label: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: "600",
    },
    meaning: {
      color: colors.text,
      fontSize: 24,
      fontWeight: "700",
      lineHeight: 30,
    },
    body: {
      color: colors.text,
      fontSize: 16,
      lineHeight: 24,
    },
    loading: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 16,
    },
    loadingText: {
      color: colors.textSecondary,
      fontSize: 16,
    },
    statusRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      minHeight: 44,
    },
    statusText: {
      color: colors.text,
      fontSize: 16,
      fontWeight: "600",
    },
    errorTitle: {
      flex: 1,
      color: colors.text,
      fontSize: 17,
      fontWeight: "700",
    },
    errorText: {
      color: colors.error,
      fontSize: 14,
    },
    chips: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    chip: {
      minHeight: 44,
      maxWidth: "100%",
      justifyContent: "center",
      paddingHorizontal: 16,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    chipText: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "600",
    },
    flat: {
      shadowOpacity: 0,
      elevation: 0,
    },
  });

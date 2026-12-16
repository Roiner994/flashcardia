import { AnimatedBottomSheet } from "@components/ui/AnimatedBottomSheet";
import { BottomSheetHeader } from "@components/ui/BottomSheetHeader";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { useStore } from "@store/useStore";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

export const ALL_DECKS_CHOICE = "all";

interface DeckPickerSheetProps {
  visible: boolean;
  onClose: () => void;
  onPick: (deckId: string) => void;
  /** Agrega «Todos los mazos» como primera opción. */
  allowAll?: boolean;
  /** Mazo que se marca con la etiqueta «Último usado». */
  highlightId?: string | null;
}

/** Hoja para elegir un mazo antes de abrir un modo o una fuente de captura. */
export function DeckPickerSheet({ visible, onClose, onPick, allowAll, highlightId }: DeckPickerSheetProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const decks = useStore((s) => s.decks);

  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      {(close) => (
        <View>
          <BottomSheetHeader title={t("menu.picker.title")} onClose={close} />
          {decks.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>{t("menu.picker.noDecks")}</Text>
              <TouchableOpacity
                style={styles.emptyButton}
                onPress={() => {
                  close();
                  router.navigate("/(tabs)/decks");
                }}
              >
                <Text style={styles.emptyButtonText}>{t("menu.picker.goDecks")}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
              {allowAll ? (
                <Option
                  label={t("menu.practice.allDecks")}
                  icon="albums-outline"
                  onPress={() => {
                    close();
                    onPick(ALL_DECKS_CHOICE);
                  }}
                  styles={styles}
                  colors={colors}
                  testID="deck-pick-all"
                />
              ) : null}
              {decks.map((deck) => (
                <Option
                  key={deck.id}
                  label={deck.title}
                  icon="layers-outline"
                  tag={deck.id === highlightId ? t("menu.picker.lastUsed") : undefined}
                  onPress={() => {
                    close();
                    onPick(deck.id);
                  }}
                  styles={styles}
                  colors={colors}
                  testID={`deck-pick-${deck.id}`}
                />
              ))}
            </ScrollView>
          )}
        </View>
      )}
    </AnimatedBottomSheet>
  );
}

function Option({ label, icon, tag, onPress, styles, colors, testID }: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  tag?: string;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
  colors: typeof Colors.light;
  testID?: string;
}) {
  return (
    <TouchableOpacity style={styles.option} onPress={onPress} accessibilityRole="button" testID={testID}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <Text style={styles.optionText} numberOfLines={1}>{label}</Text>
      {tag ? <Text style={styles.tag}>{tag}</Text> : null}
    </TouchableOpacity>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    list: { maxHeight: 420 },
    option: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingVertical: 8 },
    optionText: { flex: 1, color: colors.text, fontSize: 16, fontWeight: "600" },
    tag: { color: colors.textSecondary, fontSize: 12, fontWeight: "600", backgroundColor: colors.surfaceMuted, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: "hidden" },
    empty: { gap: 16, paddingBottom: 16 },
    emptyText: { color: colors.textSecondary, fontSize: 15 },
    emptyButton: { alignSelf: "flex-start", backgroundColor: colors.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
    emptyButtonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
  });

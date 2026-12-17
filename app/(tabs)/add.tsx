import { DeckPickerSheet } from "@components/menu/DeckPickerSheet";
import { MenuGroup, MenuRow } from "@components/menu/MenuRow";
import { CAPTURE_SOURCES, MenuEntry } from "@components/menu/captureSources";
import { useSessionGate } from "@components/menu/useSessionGate";
import { CENTERED_COLUMN } from "@constants/AppConstants";
import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import { useStore } from "@store/useStore";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function CaptureScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { guard, alert } = useSessionGate();
  const { decks, loadDecks, lastCaptureDeckId, setLastCaptureDeckId } = useStore();
  const [pending, setPending] = useState<MenuEntry | null>(null);

  useEffect(() => {
    loadDecks();
  }, []);

  const open = (entry: MenuEntry) => {
    const go = () => {
      if (entry.href) router.push(entry.href as never);
      else setPending(entry);
    };
    if (entry.needsSession) guard(go);
    else go();
  };

  const rememberedId = decks.some((d) => d.id === lastCaptureDeckId) ? lastCaptureDeckId : null;

  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.column}>
          <Text style={styles.title}>{t("menu.capture.title")}</Text>
          <Text style={styles.intro}>{t("menu.capture.intro")}</Text>
          <MenuGroup>
            {CAPTURE_SOURCES.map((entry) => (
              <MenuRow
                key={entry.key}
                icon={entry.icon}
                title={t(entry.titleKey)}
                body={t(entry.bodyKey)}
                onPress={() => open(entry)}
                testID={entry.testID}
              />
            ))}
          </MenuGroup>
        </View>
      </ScrollView>
      <DeckPickerSheet
        visible={pending !== null}
        onClose={() => setPending(null)}
        highlightId={rememberedId}
        onPick={(deckId) => {
          const entry = pending;
          setPending(null);
          if (!entry?.needsDeck) return;
          setLastCaptureDeckId(deckId);
          router.push(entry.needsDeck(deckId) as never);
        }}
      />
      {alert}
    </SafeAreaView>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { padding: 20, paddingBottom: 40 },
    column: { ...CENTERED_COLUMN },
    title: { color: colors.text, fontSize: 28, fontWeight: "800", marginTop: 8 },
    intro: { color: colors.textSecondary, fontSize: 15, marginTop: 6, marginBottom: 20 },
  });

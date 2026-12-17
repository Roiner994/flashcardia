import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useSubtitleLibrary } from "@hooks/useSubtitleLibrary";
import { useTheme } from "@hooks/useThemeColor";
import type { SubtitleFile } from "@lib/subtitles";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface Props {
  library: ReturnType<typeof useSubtitleLibrary>;
  onPicked: (file: SubtitleFile) => void;
}

/** «Tengo los subtítulos»: elegir un .srt/.vtt (se queda en el aparato), ver el cargado y volver a usar los últimos 5. */
export function SubtitleFilePicker({ library, onPicked }: Props) {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { current, recent, error } = library;

  const choose = async (id: string) => {
    await library.choose(id);
  };

  return (
    <View style={styles.box}>
      {current ? (
        <View style={styles.loaded} testID="subs-loaded">
          <View style={styles.loadedText}>
            <Text style={styles.label}>{t("watch.subs.loaded")}</Text>
            <Text style={styles.title} numberOfLines={2}>{current.title}</Text>
            <Text style={styles.hint}>{t("watch.subs.lines", { count: current.lines.length })}</Text>
          </View>
          <Button title={t("watch.subs.remove")} variant="outline" size="sm" onPress={library.unload} style={styles.flat} testID="subs-remove" />
        </View>
      ) : (
        <Button
          title={t("watch.subs.have")}
          icon="document-text-outline"
          variant="outline"
          loading={library.busy}
          onPress={async () => {
            const file = await library.pick();
            if (file) onPicked(file);
          }}
          style={styles.flat}
          testID="subs-pick"
        />
      )}
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite" testID="subs-error">
          {t(`watch.subs.errors.${error}`)}
        </Text>
      ) : null}
      <Text style={styles.hint}>{t("watch.subs.hint")}</Text>
      {!current && recent.length > 0 ? (
        <View style={styles.recent}>
          <Text style={styles.label}>{t("watch.subs.recentTitle")}</Text>
          {recent.map((r) => (
            <View key={r.id} style={styles.row} testID="subs-recent-row">
              <View style={styles.loadedText}>
                <Text style={styles.recentTitle} numberOfLines={1}>{r.title}</Text>
                <Text style={styles.hint}>{t("watch.subs.lines", { count: r.lineCount })}</Text>
              </View>
              <Button title={t("watch.subs.use")} size="sm" variant="outline" onPress={async () => { await choose(r.id); }} style={styles.flat} />
              <TouchableOpacity onPress={() => library.remove(r.id)} style={styles.trash} accessibilityRole="button" accessibilityLabel={t("watch.subs.delete")}>
                <Ionicons name="trash-outline" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    box: { gap: 10 },
    flat: { shadowOpacity: 0, elevation: 0 },
    label: { color: colors.textSecondary, fontSize: 13, fontWeight: "600" },
    hint: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
    error: { color: colors.error, fontSize: 14, lineHeight: 20 },
    loaded: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    loadedText: { flex: 1, gap: 2 },
    title: { color: colors.text, fontSize: 17, fontWeight: "700" },
    recent: { gap: 8 },
    row: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 },
    recentTitle: { color: colors.text, fontSize: 15, fontWeight: "600" },
    trash: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  });

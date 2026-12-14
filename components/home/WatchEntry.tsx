import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

/** Entradas a «aprender viendo tu serie»: el teléfono como acompañante y YouTube con subtítulos dobles. */
export function WatchEntry() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const rows = [
    { key: "companion", icon: "mic-outline" as const, title: t("watch.entryTitle"), body: t("watch.entryBody"), href: "/watch" },
    { key: "youtube", icon: "logo-youtube" as const, title: t("watch.yt.entryTitle"), body: t("watch.yt.entryBody"), href: "/watch/youtube" },
  ];

  return (
    <View style={styles.group}>
      {rows.map((row, i) => (
        <React.Fragment key={row.key}>
          {i > 0 ? <View style={styles.divider} /> : null}
          <TouchableOpacity style={styles.row} onPress={() => router.push(row.href as never)} accessibilityRole="button" accessibilityLabel={row.title} testID={`watch-entry-${row.key}`}>
            <View style={styles.icon}>
              <Ionicons name={row.icon} size={22} color={colors.primary} />
            </View>
            <View style={styles.text}>
              <Text style={styles.title}>{row.title}</Text>
              <Text style={styles.body}>{row.body}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.icon} />
          </TouchableOpacity>
        </React.Fragment>
      ))}
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    group: { marginBottom: 20, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
    row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingHorizontal: 16, paddingVertical: 10 },
    divider: { height: 1, backgroundColor: colors.border, marginLeft: 16 },
    icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceMuted },
    text: { flex: 1, gap: 2 },
    title: { color: colors.text, fontSize: 16, fontWeight: "700" },
    body: { color: colors.textSecondary, fontSize: 14 },
  });

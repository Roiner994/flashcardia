import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import React from "react";
import { useTranslation } from "react-i18next";
import { Linking, Platform, StyleSheet, Text, TouchableOpacity } from "react-native";

/** Devuelve la URL solo si es http(s) válida; si no, null. */
export const safeHttpUrl = (value?: string | null): string | null => {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
};

interface CardSourceLinkProps {
  sourceUrl?: string | null;
}

/** Enlace discreto al momento del video donde se guardó la tarjeta. Sin URL válida no muestra nada. */
export function CardSourceLink({ sourceUrl }: CardSourceLinkProps) {
  const { t } = useTranslation();
  const colors = useTheme();
  const url = safeHttpUrl(sourceUrl);
  if (!url) return null;

  const open = (e?: { stopPropagation?: () => void }) => {
    e?.stopPropagation?.();
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer");
    } else {
      Linking.openURL(url).catch(() => undefined);
    }
  };

  return (
    <TouchableOpacity
      style={styles.link}
      onPress={open}
      accessibilityRole="link"
      accessibilityLabel={t("review.viewInVideo")}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <Ionicons name="play-circle-outline" size={16} color={colors.textSecondary} />
      <Text style={[styles.text, { color: colors.textSecondary }]}>{t("review.viewInVideo")}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  link: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingVertical: 4,
  },
  text: {
    fontSize: 13,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
});

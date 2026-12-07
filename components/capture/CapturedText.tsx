import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const LONG_TEXT = 280;

interface Props {
  photoUri: string | null;
  text: string;
}

/** Miniatura de la foto y el texto leído (plegable si es largo). */
export function CapturedText({ photoUri, text }: Props) {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > LONG_TEXT;

  return (
    <View style={styles.card}>
      {photoUri ? (
        <Image
          source={{ uri: photoUri }}
          style={styles.thumb}
          resizeMode="contain"
          accessibilityLabel={t("capture.photoAlt")}
        />
      ) : null}
      <View style={styles.body}>
        <Text style={styles.label}>{t("capture.textLabel")}</Text>
        <Text style={styles.text} numberOfLines={isLong && !expanded ? 5 : undefined}>
          {text}
        </Text>
        {isLong ? (
          <TouchableOpacity
            style={styles.toggle}
            onPress={() => setExpanded((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel={expanded ? t("capture.showLess") : t("capture.showMore")}
          >
            <Text style={styles.toggleText}>{expanded ? t("capture.showLess") : t("capture.showMore")}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
    },
    thumb: {
      width: "100%",
      height: 160,
      backgroundColor: colors.border,
    },
    body: {
      padding: 16,
      gap: 6,
    },
    label: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: "600",
    },
    text: {
      color: colors.text,
      fontSize: 15,
      lineHeight: 22,
    },
    toggle: {
      minHeight: 44,
      justifyContent: "center",
      alignSelf: "flex-start",
    },
    toggleText: {
      color: colors.primary,
      fontSize: 15,
      fontWeight: "600",
    },
  });

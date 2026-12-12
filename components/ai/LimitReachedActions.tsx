import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

interface Props {
  kind: "limit" | "key";
  /** Si se da, reemplaza la navegación por defecto (p. ej. cerrar una hoja antes de ir). */
  onPress?: () => void;
}

export function LimitReachedActions({ kind, onPress }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.wrap}>
      {kind === "limit" ? <Text style={styles.hint}>{t("ai.limit.hint")}</Text> : null}
      <Button
        title={kind === "limit" ? t("ai.limit.cta") : t("ai.keyFailed.cta")}
        variant="outline"
        style={styles.flat}
        onPress={onPress ?? (() => router.push("/ai-usage" as never))}
      />
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    wrap: { gap: 10 },
    hint: { color: colors.textSecondary, fontSize: 15, lineHeight: 22 },
    flat: { minHeight: 48, shadowOpacity: 0, elevation: 0 },
  });

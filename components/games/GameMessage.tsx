import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

interface GameMessageProps {
  title: string;
  body?: string;
  actions: { label: string; onPress: () => void; outline?: boolean }[];
}

export const GameMessage = ({ title, body, actions }: GameMessageProps) => {
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.container} accessibilityLiveRegion="polite">
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      {body ? <Text style={styles.body}>{body}</Text> : null}
      <View style={styles.actions}>
        {actions.map((a) => (
          <Button
            key={a.label}
            title={a.label}
            variant={a.outline ? "outline" : "primary"}
            style={styles.flat}
            onPress={a.onPress}
          />
        ))}
      </View>
    </View>
  );
};

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: { gap: 12, paddingTop: 40 },
    title: { color: colors.text, fontSize: 24, fontWeight: "800" },
    body: { color: colors.textSecondary, fontSize: 16, lineHeight: 24 },
    actions: { gap: 12, marginTop: 12 },
    flat: { shadowOpacity: 0, elevation: 0 },
  });

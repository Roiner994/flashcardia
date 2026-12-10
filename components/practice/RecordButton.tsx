import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import React, { useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const HOLD_THRESHOLD_MS = 500;

interface RecordButtonProps {
  recording: boolean;
  disabled?: boolean;
  elapsedMs: number;
  maxMs: number;
  onStart: () => void;
  onStop: () => void;
}

const formatTime = (ms: number) => {
  const total = Math.floor(ms / 1000);
  return `0:${String(total).padStart(2, "0")}`;
};

export const RecordButton = ({
  recording,
  disabled,
  elapsedMs,
  maxMs,
  onStart,
  onStop,
}: RecordButtonProps) => {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isWeb = Platform.OS === "web";

  // Native: hold to talk. A quick tap leaves the recording on; tap again to stop.
  const pressStartedAt = useRef(0);
  const stopOnRelease = useRef(false);

  const handlePressIn = () => {
    if (isWeb || disabled) return;
    if (recording) {
      stopOnRelease.current = true;
      onStop();
      return;
    }
    stopOnRelease.current = false;
    pressStartedAt.current = Date.now();
    onStart();
  };

  const handlePressOut = () => {
    if (isWeb) return;
    if (stopOnRelease.current) {
      stopOnRelease.current = false;
      return;
    }
    if (Date.now() - pressStartedAt.current >= HOLD_THRESHOLD_MS) onStop();
  };

  const handlePress = () => {
    if (!isWeb || disabled) return;
    if (recording) onStop();
    else onStart();
  };

  const hint = recording
    ? isWeb
      ? t("practice.tapToStop")
      : t("practice.releaseToStop")
    : isWeb
      ? t("practice.tapToStart")
      : t("practice.holdToSpeak");

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[
          styles.button,
          recording && styles.buttonRecording,
          disabled && styles.disabled,
        ]}
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={recording ? t("practice.stopLabel") : t("practice.recordLabel")}
        accessibilityState={{ disabled: !!disabled, busy: recording }}
      >
        <Ionicons
          name={recording ? "stop" : "mic"}
          size={36}
          color={colors.white}
        />
      </TouchableOpacity>
      <Text style={styles.status} accessibilityLiveRegion="polite">
        {recording
          ? t("practice.recording", { time: formatTime(elapsedMs), max: formatTime(maxMs) })
          : hint}
      </Text>
      {recording ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
};

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      gap: 12,
    },
    button: {
      width: 88,
      height: 88,
      borderRadius: 44,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    buttonRecording: {
      backgroundColor: colors.error,
    },
    disabled: {
      opacity: 0.5,
    },
    status: {
      color: colors.text,
      fontSize: 16,
      fontWeight: "600",
      textAlign: "center",
    },
    hint: {
      color: colors.textSecondary,
      fontSize: 13,
      textAlign: "center",
    },
  });

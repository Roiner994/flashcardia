import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import { Image } from "expo-image";
import React, { useMemo } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";

interface LogoWithBackgroundProps {
  width?: number;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

export function LogoWithBackground({
  width = 64,
  height = 64,
  style,
}: LogoWithBackgroundProps) {
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View
      style={[
        styles.logoPill,
        {
          width: width*1.33,
          height: height*1.33,
          borderRadius: width * 1.33 * 0.224, // Mismo radio que el ícono de iOS
        },
        style,
      ]}
    >
      <Image
        source={require("@assets/images/only-icon.png")}
        style={{
          width: width,
          height: height,
        }}
        contentFit="contain"
      />
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    logoPill: {
      backgroundColor: colors.brandInk,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: colors.brandInk,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.18,
      shadowRadius: 12,
      elevation: 5,
    },
  });

import { useTheme } from "@hooks/useThemeColor";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";
import { useTranslation } from "react-i18next";
import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import "../../global.css";

/** Desde este ancho el menú pasa a una barra lateral en vez de la barra de abajo. */
const WIDE_BREAKPOINT = 1024;

type IconName = keyof typeof Ionicons.glyphMap;

const TABS: { name: string; titleKey: string; icon: IconName; iconOutline: IconName }[] = [
  { name: "index", titleKey: "tabs.today", icon: "today", iconOutline: "today-outline" },
  { name: "add", titleKey: "tabs.capture", icon: "add-circle", iconOutline: "add-circle-outline" },
  { name: "train", titleKey: "tabs.practice", icon: "barbell", iconOutline: "barbell-outline" },
  { name: "decks", titleKey: "tabs.decks", icon: "layers", iconOutline: "layers-outline" },
  { name: "profile", titleKey: "tabs.profile", icon: "person-circle", iconOutline: "person-circle-outline" },
];

export default function TabLayout() {
  const { t } = useTranslation();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE_BREAKPOINT;
  // Ensure minimum padding for labels on all platforms where bottom inset might be 0
  const bottomPadding = Math.max(insets.bottom, 16);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.tabIconSelected,
        tabBarInactiveTintColor: colors.tabIconDefault,
        headerShown: false,
        tabBarPosition: wide ? "left" : "bottom",
        tabBarVariant: wide ? "material" : "uikit",
        tabBarStyle: wide
          ? { backgroundColor: colors.surface, borderRightWidth: 0, minWidth: 200, paddingTop: 24 }
          : {
              backgroundColor: colors.surface,
              borderTopWidth: 0,
              elevation: 0,
              minHeight: 65 + bottomPadding,
              paddingBottom: bottomPadding,
              paddingTop: 10,
            },
        tabBarLabelStyle: wide ? { fontSize: 15, fontWeight: "600" } : { fontSize: 11, fontWeight: "600", marginTop: 4 },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(tab.titleKey),
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? tab.icon : tab.iconOutline} size={24} color={color as string} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

import { LanguageModal } from "@components/modals/LanguageModal";
import { CENTERED_COLUMN, PLAY_PACKAGE, SUPPORT_EMAIL, legalUrl } from "@constants/AppConstants";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { changeLanguage } from "@i18n";
import { useStore } from "@store/useStore";
import { AccountService } from "@services/AccountService";
import * as Application from "expo-application";
import Constants from "expo-constants";
import { Image } from "expo-image";
import { useGoLogin } from "@hooks/useGoLogin";
import { Link, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface SettingItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  color?: string;
  onPress?: () => void;
  isDestructive?: boolean;
  colors: typeof Colors.light;
  styles: ReturnType<typeof createStyles>;
}

const SettingItem = React.memo(({ icon, label, value, color, onPress, isDestructive = false, colors, styles }: SettingItemProps) => (
  <TouchableOpacity style={styles.settingItem} onPress={onPress}>
    <View
      style={[
        styles.settingIconContainer,
        {
          backgroundColor: isDestructive
            ? colors.error + "20"
            : colors.background,
        },
      ]}
    >
      <Ionicons
        name={icon}
        size={20}
        color={isDestructive ? colors.error : (color || colors.textSecondary)}
      />
    </View>
    <Text
      style={[styles.settingLabel, isDestructive && { color: colors.error }]}
    >
      {label}
    </Text>
    {value ? (
      <Text style={styles.settingValue}>{value}</Text>
    ) : (
      <Ionicons name="chevron-forward" size={18} color={colors.icon} />
    )}
  </TouchableOpacity>
));

export default function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const goLogin = useGoLogin();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const {
    session,
    signOut,
    checkSession,
    dailyNewLimit,
    setDailyLimit,
    themeMode,
    setThemeMode,
  } = useStore();

  const [languageModalVisible, setLanguageModalVisible] = useState(false);
  const [hasPassword, setHasPassword] = useState(true);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  useEffect(() => {
    // Quien entró solo con Google no tiene contraseña que cambiar.
    if (!session) return;
    AccountService.getAccount().then((a) => setHasPassword(a.has_password)).catch(() => {});
  }, [session?.user?.id]);

  const versionLabel =
    Platform.OS === "web"
      ? Constants.expoConfig?.version ?? ""
      : `${Application.nativeApplicationVersion} (${Application.nativeBuildVersion})`;
  const rateApp = () =>
    Linking.openURL(`market://details?id=${PLAY_PACKAGE}`).catch(() =>
      Linking.openURL(`https://play.google.com/store/apps/details?id=${PLAY_PACKAGE}`),
    );

  const supportItems = (
    <>
      <SettingItem
        icon="help-circle-outline"
        label={t("settings.helpCenter")}
        color={colors.textSecondary}
        colors={colors}
        styles={styles}
        onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Flashcardia%20Support`)}
      />
      <View style={styles.divider} />
      <SettingItem
        icon="shield-checkmark-outline"
        label={t("store.legal.privacy")}
        color={colors.textSecondary}
        colors={colors}
        styles={styles}
        onPress={() => Linking.openURL(legalUrl("privacy", i18n.language))}
      />
      <View style={styles.divider} />
      <SettingItem
        icon="document-text-outline"
        label={t("store.legal.terms")}
        color={colors.textSecondary}
        colors={colors}
        styles={styles}
        onPress={() => Linking.openURL(legalUrl("terms", i18n.language))}
      />
      {Platform.OS === "android" ? (
        <>
          <View style={styles.divider} />
          <SettingItem
            icon="star-outline"
            label={t("settings.rateApp")}
            color={colors.warning}
            colors={colors}
            styles={styles}
            onPress={rateApp}
          />
        </>
      ) : null}
    </>
  );


  if (!session) {
    return (
      <SafeAreaView edges={["top"]} style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>{t("tabs.profile")}</Text>
        </View>

        <ScrollView
          style={styles.scrollView}
          showsVerticalScrollIndicator={false}
        >
          {/* Guest Header */}
          <View style={styles.guestCard}>
            <View style={styles.guestIconBg}>
              <Ionicons
                name="cloud-offline-outline"
                size={32}
                color={colors.textSecondary}
              />
            </View>
            <View style={styles.guestInfo}>
              <Text style={styles.guestTitle}>{t("settings.guestMode")}</Text>
              <Text style={styles.guestSubtitle}>
                {t("settings.guestSubtitle")}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.signInButton}
              onPress={goLogin}
            >
              <Text style={styles.signInButtonText}>
                {t("settings.signIn")}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Common Settings for Guests */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("settings.preferences")}</Text>
            <View style={styles.card}>
              <SettingItem
                icon="moon-outline"
                label={t("settings.darkMode")}
                value={t(`settings.theme${themeMode.charAt(0).toUpperCase() + themeMode.slice(1)}`)}
                color={colors.info}
                colors={colors}
                styles={styles}
                onPress={() => {
                  const modes: ("system" | "light" | "dark")[] = [
                    "system",
                    "light",
                    "dark",
                  ];
                  const next =
                    modes[(modes.indexOf(themeMode) + 1) % modes.length];
                  setThemeMode(next);
                }}
              />
              <View style={styles.divider} />
              <SettingItem
                icon="language-outline"
                label={t("settings.language")}
                value={i18n.language.startsWith("es") ? "Español" : "English"}
                color={colors.warning}
                colors={colors}
                styles={styles}
                onPress={() => setLanguageModalVisible(true)}
              />
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t("settings.support")}</Text>
            <View style={styles.card}>
            {supportItems}
            </View>
          </View>

          <View style={styles.footer}>
            <Text style={styles.versionText}>
              {t("settings.version")} {versionLabel}
            </Text>
            <Text style={styles.madeWith}>{t("settings.madeWith")}</Text>
          </View>
        </ScrollView>
        <LanguageModal
          visible={languageModalVisible}
          onClose={() => setLanguageModalVisible(false)}
          onSelectLanguage={changeLanguage}
          currentLanguage={i18n.language}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{t("tabs.profile")}</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Section */}
        <View style={styles.profileCard}>
          {session?.user?.user_metadata?.avatar_url ? (
            <Image
              source={{ uri: session.user.user_metadata.avatar_url }}
              style={styles.profileImage}
            />
          ) : (
            <View style={[styles.profileImage, styles.profileImagePlaceholder]}>
              <Ionicons name="person" size={24} color={colors.white} />
            </View>
          )}
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>
              {(session?.user?.user_metadata?.full_name && !session.user.user_metadata.full_name.includes("@") ? session.user.user_metadata.full_name : session.user.email.split("@")[0])}
            </Text>
            <Text style={styles.profileEmail}>{session.user.email}</Text>
          </View>
          <Link href="/edit-profile" asChild>
            <TouchableOpacity style={styles.editButton}>
              <Ionicons name="pencil" size={16} color={colors.primary} />
            </TouchableOpacity>
          </Link>
        </View>

        {/* Settings Groups */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("settings.learningRules")}</Text>
          <View style={styles.card}>
            <View style={styles.settingItem}>
              <View
                style={[
                  styles.settingIconContainer,
                  { backgroundColor: colors.info + "20" },
                ]}
              >
                <Ionicons
                  name="calendar-outline"
                  size={20}
                  color={colors.info}
                />
              </View>
              <Text style={styles.settingLabel}>
                {t("settings.dailyNewLimit")}
              </Text>
              <View style={styles.limitControls}>
                <TouchableOpacity
                  onPress={() => setDailyLimit(Math.max(1, dailyNewLimit - 1))}
                  style={styles.controlButton}
                >
                  <Ionicons
                    name="remove"
                    size={20}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
                <Text style={styles.limitValue}>{dailyNewLimit}</Text>
                <TouchableOpacity
                  onPress={() => setDailyLimit(dailyNewLimit + 1)}
                  style={styles.controlButton}
                >
                  <Ionicons name="add" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("ai.title")}</Text>
          <View style={styles.card}>
            <SettingItem
              icon="sparkles-outline"
              label={t("ai.settingsEntry")}
              color={colors.primary}
              colors={colors}
              styles={styles}
              onPress={() => router.push("/ai-usage" as never)}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("settings.preferences")}</Text>
          <View style={styles.card}>
            <SettingItem
              icon="moon-outline"
              label={t("settings.darkMode")}
              value={t(`settings.theme${themeMode.charAt(0).toUpperCase() + themeMode.slice(1)}`)}
              color={colors.info}
              colors={colors}
              styles={styles}
              onPress={() => {
                const modes: ("system" | "light" | "dark")[] = [
                  "system",
                  "light",
                  "dark",
                ];
                const next = modes[(modes.indexOf(themeMode) + 1) % modes.length];
                setThemeMode(next);
              }}
            />
            <View style={styles.divider} />
            <SettingItem
              icon="language-outline"
              label={t("settings.language")}
              value={i18n.language.startsWith("es") ? "Español" : "English"}
              color={colors.warning}
              colors={colors}
              styles={styles}
              onPress={() => setLanguageModalVisible(true)}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("settings.syncSecurity")}</Text>
          <View style={styles.card}>
            <SettingItem
              icon="cloud-upload-outline"
              label={t("settings.automaticSync")}
              value="ON"
              color={colors.success}
              colors={colors}
              styles={styles}
            />
            {hasPassword ? (
              <>
                <View style={styles.divider} />
                <SettingItem
                  icon="lock-closed-outline"
                  label={t("settings.changePassword")}
                  color={colors.textSecondary}
                  colors={colors}
                  styles={styles}
                  onPress={() => router.push("/change-password")}
                />
              </>
            ) : null}
            <View style={styles.divider} />
            <SettingItem
              icon="ban-outline"
              label={t("store.account.blockedItem")}
              color={colors.textSecondary}
              colors={colors}
              styles={styles}
              onPress={() => router.push("/account/blocked" as never)}
            />
            <View style={styles.divider} />
            <SettingItem
              icon="trash-outline"
              label={t("store.account.deleteItem")}
              isDestructive
              colors={colors}
              styles={styles}
              onPress={() => router.push("/account/delete" as never)}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("settings.support")}</Text>
          <View style={styles.card}>
            {supportItems}
          </View>
        </View>

        {/* Account Actions */}
        <View style={styles.section}>
          <View style={styles.card}>
            <SettingItem
              icon="log-out-outline"
              label={t("settings.signOut")}
              onPress={() => signOut()}
              isDestructive={true}
              colors={colors}
              styles={styles}
            />
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.versionText}>
            {t("settings.version")} {versionLabel}
          </Text>
          <Text style={styles.madeWith}>{t("settings.madeWith")}</Text>
        </View>
      </ScrollView>
      <LanguageModal
        visible={languageModalVisible}
        onClose={() => setLanguageModalVisible(false)}
        onSelectLanguage={changeLanguage}
        currentLanguage={i18n.language}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      ...CENTERED_COLUMN,
      paddingHorizontal: 20,
      paddingVertical: 16,
      // Removed background/border for cleaner look
    },
    headerTitle: {
      fontSize: 28,
      fontWeight: "800",
      color: colors.text,
    },
    scrollView: {
      flex: 1,
      ...CENTERED_COLUMN,
    },
    // Guest Card Styles
    guestCard: {
      backgroundColor: colors.surface,
      margin: 20,
      padding: 24,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 10,
    },
    guestIconBg: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.background,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 16,
    },
    guestInfo: {
      alignItems: "center",
      marginBottom: 20,
    },
    guestTitle: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.text,
      marginBottom: 8,
    },
    guestSubtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 20,
    },
    signInButton: {
      backgroundColor: colors.primary,
      paddingHorizontal: 32,
      paddingVertical: 12,
      borderRadius: 12,
      width: "100%",
      alignItems: "center",
    },
    signInButtonText: {
      color: "white",
      fontWeight: "700",
      fontSize: 16,
    },
    // Profile Card
    profileCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      margin: 20,
      padding: 20,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 10,
      elevation: 2,
    },
    profileImage: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: colors.background,
    },
    profileImagePlaceholder: {
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    profileInfo: {
      flex: 1,
      marginLeft: 16,
    },
    profileName: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 4,
    },
    profileEmail: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    editButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.primary + "20",
      alignItems: "center",
      justifyContent: "center",
    },
    section: {
      marginBottom: 24,
      paddingHorizontal: 20,
    },
    sectionTitle: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 1,
      marginLeft: 8,
      marginBottom: 8,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
    },
    settingItem: {
      flexDirection: "row",
      alignItems: "center",
      padding: 16,
    },
    settingIconContainer: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 16,
    },
    settingLabel: {
      flex: 1,
      fontSize: 14,
      fontWeight: "600",
      color: colors.text,
    },
    settingValue: {
      fontSize: 14,
      color: colors.textSecondary,
      marginRight: 4,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginLeft: 72,
    },
    footer: {
      alignItems: "center",
      paddingVertical: 32,
      paddingBottom: 48,
    },
    versionText: {
      fontSize: 12,
      color: colors.textSecondary,
      marginBottom: 4,
    },
    madeWith: {
      fontSize: 12,
      color: colors.icon,
      fontWeight: "500",
    },
    limitControls: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.background,
      borderRadius: 12,
      padding: 4,
    },
    controlButton: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: 1,
    },
    limitValue: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
      marginHorizontal: 16,
      minWidth: 24,
      textAlign: "center",
    },
  });

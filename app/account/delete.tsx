import { CustomAlert } from "@components/modals/CustomAlert";
import { Button } from "@components/ui/Button";
import { Input } from "@components/ui/Input";
import { legalUrl } from "@constants/AppConstants";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { clearAiKey } from "@lib/aiKey";
import { clearLocalSession } from "@lib/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Account, AccountService } from "@services/AccountService";
import { ApiError } from "@services/ApiClient";
import { useStore } from "@store/useStore";
import { Redirect, Stack, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Phase = "loading" | "form" | "deleting" | "done";

// Datos que la app guarda en este teléfono y que dejan de tener sentido sin la cuenta.
const LOCAL_KEYS = ["local_decks", "local_cards", "last_opened", "last_capture_deck_id", "migration_completed", "reading:lastLevel"];

export default function DeleteAccountScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const session = useStore((s) => s.session);
  const [account, setAccount] = useState<Account | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [needRelogin, setNeedRelogin] = useState(false);

  useEffect(() => {
    if (!session) return;
    AccountService.getAccount()
      .then((a) => {
        setAccount(a);
        setNeedRelogin(!a.has_password && !a.recent_login);
        setPhase("form");
      })
      .catch(() => {
        setError(t("store.account.failed"));
        setPhase("form");
      });
  }, [session?.user?.id]);

  if (!session && phase !== "done") return <Redirect href="/(auth)/login" />;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/profile"));
  const hasPassword = account?.has_password ?? true;
  const canDelete = phase === "form" && !needRelogin && (!hasPassword || password.length > 0);

  const reLogin = () => router.push({ pathname: "/(auth)/login", params: { next: "/account/delete" } });

  const doDelete = async () => {
    setConfirm(false);
    setError(null);
    setPhase("deleting");
    try {
      await AccountService.deleteAccount(hasPassword ? password : undefined);
      await clearAiKey();
      await AsyncStorage.multiRemove(LOCAL_KEYS);
      useStore.setState({ lastOpened: null, lastCaptureDeckId: null });
      await clearLocalSession();
      setPhase("done");
    } catch (e) {
      setPhase("form");
      const err = e as ApiError;
      const code = err.message;
      if (code === "wrong_password") setError(t("store.account.wrongPassword"));
      else if (code === "password_required") setError(t("store.account.passwordRequired"));
      else if (code === "recent_login_required") setNeedRelogin(true);
      else if (err.code === "network") setError(t("store.account.offline"));
      else if (err.code === "not_logged_in") {
        await clearLocalSession();
      } else if (code === "delete_failed") setError(t("store.account.retryDelete"));
      else setError(t("store.account.failed"));
    }
  };

  if (phase === "done") {
    return (
      <SafeAreaView style={styles.container}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.doneBox} testID="account-deleted">
          <Ionicons name="checkmark-circle-outline" size={56} color={colors.success} />
          <Text style={styles.heading}>{t("store.account.deletedTitle")}</Text>
          <Text style={styles.body}>{t("store.account.deletedBody")}</Text>
          <Button title={t("store.account.deletedButton")} onPress={() => router.replace("/")} testID="account-deleted-continue" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.column}>
          <View style={styles.top}>
            <TouchableOpacity style={styles.back} onPress={goBack} accessibilityRole="button" accessibilityLabel={t("common.back")}>
              <Ionicons name="chevron-back" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text style={styles.heading} accessibilityRole="header">{t("store.account.deleteTitle")}</Text>
          </View>

          <Text style={styles.body}>{t("store.account.deleteIntro")}</Text>
          <View style={styles.box}>
            <Text style={styles.list}>{t("store.account.whatDeleted")}</Text>
            <Text style={styles.note}>{t("store.account.localKey")}</Text>
            <Text style={styles.note}>{t("store.account.othersKeepCopy")}</Text>
          </View>
          <View style={styles.links}>
            <TouchableOpacity onPress={() => Linking.openURL(legalUrl("privacy", i18n.language))} accessibilityRole="link">
              <Text style={styles.link}>{t("store.legal.privacy")}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => Linking.openURL(legalUrl("terms", i18n.language))} accessibilityRole="link">
              <Text style={styles.link}>{t("store.legal.terms")}</Text>
            </TouchableOpacity>
          </View>

          {needRelogin ? (
            <View style={styles.box} testID="account-relogin">
              <Text style={styles.boxTitle}>{t("store.account.reLoginTitle")}</Text>
              <Text style={styles.body}>{t("store.account.reLoginBody")}</Text>
              <Button title={t("store.account.reLoginButton")} variant="outline" onPress={reLogin} />
            </View>
          ) : hasPassword && phase !== "loading" ? (
            <Input
              label={t("store.account.passwordLabel")}
              value={password}
              onChangeText={(v) => { setPassword(v); setError(null); }}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
              testID="account-delete-password"
            />
          ) : null}

          {error ? <Text style={styles.error} accessibilityLiveRegion="polite" testID="account-delete-error">{error}</Text> : null}

          <Button
            title={phase === "deleting" ? t("store.account.deleting") : t("store.account.deleteButton")}
            variant="danger"
            loading={phase === "deleting"}
            disabled={!canDelete}
            onPress={() => setConfirm(true)}
            testID="account-delete-button"
          />
        </View>
      </ScrollView>
      <CustomAlert
        visible={confirm}
        type="danger"
        title={t("store.account.confirmTitle")}
        message={t("store.account.confirmBody")}
        onClose={() => setConfirm(false)}
        onConfirm={doDelete}
        confirmText={t("store.account.confirmYes")}
        cancelText={t("common.cancel")}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { flexGrow: 1, alignItems: "center", paddingHorizontal: 20, paddingVertical: 16 },
    column: { width: "100%", maxWidth: 560, gap: 16 },
    top: { flexDirection: "row", alignItems: "center", gap: 8 },
    back: { width: 44, height: 44, alignItems: "center", justifyContent: "center", marginLeft: -10 },
    heading: { color: colors.text, fontSize: 22, fontWeight: "800", flexShrink: 1 },
    body: { color: colors.textSecondary, fontSize: 15, lineHeight: 22 },
    box: { gap: 10, padding: 16, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    boxTitle: { color: colors.text, fontSize: 16, fontWeight: "700" },
    list: { color: colors.text, fontSize: 15, lineHeight: 24 },
    note: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
    links: { flexDirection: "row", gap: 20 },
    link: { color: colors.primary, fontSize: 15, fontWeight: "600" },
    error: { color: colors.error, fontSize: 14 },
    doneBox: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 },
  });

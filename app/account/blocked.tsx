import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { BlockedPerson, SocialService } from "@services/SocialService";
import { useStore } from "@store/useStore";
import { Image } from "expo-image";
import { Redirect, Stack, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/** Perfil › Personas bloqueadas: lista y desbloquear. */
export default function BlockedScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const session = useStore((s) => s.session);
  const bumpCommunity = useStore((s) => s.bumpCommunity);
  const [people, setPeople] = useState<BlockedPerson[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!session) return;
    SocialService.listBlocks().then(setPeople).catch(() => setError(true));
  }, [session?.user?.id]);

  if (!session) return <Redirect href="/(auth)/login" />;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/profile"));
  const unblock = async (id: string) => {
    try {
      await SocialService.unblock(id);
      setPeople((prev) => (prev ? prev.filter((p) => p.user_id !== id) : prev));
      bumpCommunity();
    } catch (e) {
      console.error(e);
      setError(true);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <View style={styles.top}>
            <TouchableOpacity style={styles.back} onPress={goBack} accessibilityRole="button" accessibilityLabel={t("common.back")}>
              <Ionicons name="chevron-back" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text style={styles.heading} accessibilityRole="header">{t("store.account.blockedTitle")}</Text>
          </View>
          {people === null && !error ? <ActivityIndicator color={colors.primary} /> : null}
          {error ? <Text style={styles.empty}>{t("store.moderation.error")}</Text> : null}
          {people && people.length === 0 ? <Text style={styles.empty} testID="blocked-empty">{t("store.account.blockedEmpty")}</Text> : null}
          {people?.map((p) => (
            <View key={p.user_id} style={styles.row} testID="blocked-row">
              {p.avatar_url ? (
                <Image source={{ uri: p.avatar_url }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarEmpty]}>
                  <Ionicons name="person" size={20} color={colors.textSecondary} />
                </View>
              )}
              <View style={styles.text}>
                <Text style={styles.name} numberOfLines={1}>{p.full_name || p.username || t("community.anonymous")}</Text>
                <Text style={styles.date}>{t("store.account.blockedOn", { date: new Date(p.blocked_at).toLocaleDateString(undefined) })}</Text>
              </View>
              <TouchableOpacity style={styles.unblock} onPress={() => unblock(p.user_id)} accessibilityRole="button" testID="unblock">
                <Text style={styles.unblockText}>{t("store.account.unblock")}</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { flexGrow: 1, alignItems: "center", paddingHorizontal: 20, paddingVertical: 16 },
    column: { width: "100%", maxWidth: 560, gap: 12 },
    top: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
    back: { width: 44, height: 44, alignItems: "center", justifyContent: "center", marginLeft: -10 },
    heading: { color: colors.text, fontSize: 22, fontWeight: "800" },
    empty: { color: colors.textSecondary, fontSize: 15 },
    row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    avatar: { width: 40, height: 40, borderRadius: 20 },
    avatarEmpty: { alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceMuted },
    text: { flex: 1, gap: 2 },
    name: { color: colors.text, fontSize: 16, fontWeight: "700" },
    date: { color: colors.textSecondary, fontSize: 13 },
    unblock: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.surfaceMuted },
    unblockText: { color: colors.text, fontSize: 14, fontWeight: "700" },
  });

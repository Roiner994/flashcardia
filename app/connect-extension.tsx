import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import { ApiError, apiFetch } from "@services/ApiClient";
import { useStore } from "@store/useStore";
import { useGoLogin } from "@hooks/useGoLogin";
import { Stack, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Phase = "checking" | "no_extension" | "no_session" | "ready" | "connecting" | "connected" | "error";
type ErrorKind = "network" | "link" | "generic";

interface ExtensionMessage {
  source?: unknown;
  type?: unknown;
  connected?: unknown;
  email?: unknown;
  ok?: unknown;
}

const PING_WAIT_MS = 1500;
const PING_TRIES = 3;
const LINK_WAIT_MS = 15000;

/** Espera un mensaje de la extensión (mismo origen, misma ventana) o vence el plazo. */
function waitForExtension(type: string, ms: number): Promise<ExtensionMessage | null> {
  return new Promise((resolve) => {
    const finish = (value: ExtensionMessage | null) => {
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      resolve(value);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      const data = event.data as ExtensionMessage | null;
      if (!data || data.source !== "flashcardia-extension" || data.type !== type) return;
      finish(data);
    };
    const timer = setTimeout(() => finish(null), ms);
    window.addEventListener("message", onMessage);
  });
}

function post(message: Record<string, unknown>) {
  window.postMessage({ source: "flashcardia-app", ...message }, window.location.origin);
}

async function pingExtension(): Promise<ExtensionMessage | null> {
  for (let i = 0; i < PING_TRIES; i++) {
    const reply = waitForExtension("FLASHCARDIA_PONG", PING_WAIT_MS);
    post({ type: "FLASHCARDIA_PING" });
    const pong = await reply;
    if (pong) return pong;
  }
  return null;
}

function useConnectExtension() {
  const session = useStore((s) => s.session);
  const sessionEmail = session?.user?.email ?? null;
  const [phase, setPhase] = useState<Phase>("checking");
  const [alreadyConnected, setAlreadyConnected] = useState(false);
  const [extensionEmail, setExtensionEmail] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<ErrorKind>("generic");
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const detect = useCallback(async () => {
    setPhase("checking");
    const pong = await pingExtension();
    if (!alive.current) return;
    if (!pong) {
      setPhase("no_extension");
      return;
    }
    if (pong.connected === true) {
      setAlreadyConnected(true);
      setExtensionEmail(typeof pong.email === "string" ? pong.email : null);
      setPhase("connected");
      return;
    }
    setAlreadyConnected(false);
    setPhase(session ? "ready" : "no_session");
  }, [session, sessionEmail]);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    detect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Si la sesión cambia mientras se espera en «sin sesión» / «lista», ajusta el estado.
  useEffect(() => {
    if (phase === "no_session" && session) setPhase("ready");
    if (phase === "ready" && !session) setPhase("no_session");
  }, [session, phase]);

  const connect = useCallback(async () => {
    setPhase("connecting");
    try {
      const { token_hash } = await apiFetch<{ token_hash: string }>("/api/extension/link", { method: "POST" });
      const reply = waitForExtension("FLASHCARDIA_LINKED", LINK_WAIT_MS);
      post({ type: "FLASHCARDIA_LINK", token_hash });
      const linked = await reply;
      if (!alive.current) return;
      if (linked && linked.ok === true) {
        setAlreadyConnected(false);
        setExtensionEmail(typeof linked.email === "string" ? linked.email : sessionEmail);
        setPhase("connected");
        return;
      }
      setErrorKind("link");
      setPhase("error");
    } catch (e) {
      if (!alive.current) return;
      if (e instanceof ApiError && e.code === "not_logged_in") {
        setPhase("no_session");
        return;
      }
      setErrorKind(e instanceof ApiError && e.code === "network" ? "network" : "generic");
      setPhase("error");
    }
  }, [sessionEmail]);

  return { phase, alreadyConnected, extensionEmail, sessionEmail, errorKind, detect, connect };
}

export default function ConnectExtensionScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const goLogin = useGoLogin();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const s = useConnectExtension();

  const renderMessage = (
    title: string,
    body: string | null,
    actions: { label: string; onPress: () => void; outline?: boolean }[],
    extra?: React.ReactNode
  ) => (
    <View style={styles.message}>
      <Text style={styles.messageTitle} accessibilityRole="header">{title}</Text>
      {body ? <Text style={styles.messageBody}>{body}</Text> : null}
      {extra}
      <View style={styles.actions}>
        {actions.map((a) => (
          <Button
            key={a.label}
            title={a.label}
            variant={a.outline ? "outline" : "primary"}
            style={styles.flatButton}
            onPress={a.onPress}
          />
        ))}
      </View>
    </View>
  );

  const renderBody = () => {
    if (Platform.OS !== "web") {
      return renderMessage(t("extension.nativeTitle"), t("extension.nativeBody"), []);
    }
    const email = s.extensionEmail ?? s.sessionEmail ?? t("extension.connectedNoEmail");
    switch (s.phase) {
      case "checking":
        return (
          <View style={styles.center} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.centerText}>{t("extension.checking")}</Text>
          </View>
        );
      case "no_extension":
        return renderMessage(
          t("extension.noExtensionTitle"),
          t("extension.noExtensionBody"),
          [{ label: t("extension.searchAgain"), onPress: s.detect }],
          <View style={styles.steps}>
            {(["step1", "step2", "step3", "step4"] as const).map((k, i) => (
              <Text key={k} style={styles.step}>{`${i + 1}. ${t(`extension.${k}`)}`}</Text>
            ))}
          </View>
        );
      case "no_session":
        return renderMessage(t("extension.noSessionTitle"), t("extension.noSessionBody"), [
          { label: t("extension.goLogin"), onPress: goLogin },
        ]);
      case "ready":
        return renderMessage(
          t("extension.readyTitle"),
          t("extension.readyBody", { email: s.sessionEmail ?? t("extension.connectedNoEmail") }),
          [{ label: t("extension.connect"), onPress: s.connect }]
        );
      case "connecting":
        return (
          <View style={styles.center} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.centerText}>{t("extension.connecting")}</Text>
          </View>
        );
      case "connected":
        return renderMessage(
          t("extension.connectedTitle"),
          t(s.alreadyConnected ? "extension.connectedAlready" : "extension.connectedBody", { email }),
          [
            { label: t("extension.goDecks"), onPress: () => router.replace("/(tabs)/decks") },
            ...(s.alreadyConnected && s.sessionEmail
              ? [{ label: t("extension.connectAgain"), onPress: s.connect, outline: true }]
              : []),
          ],
          <View style={styles.steps}>
            <Text style={styles.stepsTitle}>{t("extension.howTitle")}</Text>
            {(["how1", "how2", "how3"] as const).map((k, i) => (
              <Text key={k} style={styles.step}>{`${i + 1}. ${t(`extension.${k}`)}`}</Text>
            ))}
          </View>
        );
      case "error": {
        const key = s.errorKind === "network" ? "errorNetwork" : s.errorKind === "link" ? "errorLink" : "errorGeneric";
        return renderMessage(t("extension.errorTitle"), t(`extension.${key}`), [
          { label: t("extension.retry"), onPress: s.sessionEmail ? s.connect : s.detect },
        ]);
      }
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.column}>
          {renderBody()}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scrollContent: { flexGrow: 1, alignItems: "center", paddingHorizontal: 20, paddingVertical: 40 },
    column: { width: "100%", maxWidth: 560, gap: 20 },
    center: { alignItems: "center", justifyContent: "center", gap: 12, paddingVertical: 40 },
    centerText: { color: colors.textSecondary, fontSize: 15 },
    message: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 24,
      gap: 14,
    },
    messageTitle: { color: colors.text, fontSize: 22, fontWeight: "700" },
    messageBody: { color: colors.textSecondary, fontSize: 16, lineHeight: 24 },
    steps: { gap: 8 },
    stepsTitle: { color: colors.text, fontSize: 15, fontWeight: "700" },
    step: { color: colors.text, fontSize: 15, lineHeight: 22 },
    actions: { gap: 10, marginTop: 6 },
    flatButton: { minHeight: 48, shadowOpacity: 0, elevation: 0 },
  });

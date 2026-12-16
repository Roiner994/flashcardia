import { LogoWithBackground } from "@components/LogoWithBackground";
import { LegalLine } from "@components/legal/LegalLine";
import { Button } from "@components/ui/Button";
import { Input } from "@components/ui/Input";
import { goalRoute, isGoal } from "@components/onboarding/goals";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { signInWithPassword, signUp, signInWithGoogleIdToken, startGoogleWeb } from "@lib/auth";
import { safeNext, savePendingReturn } from "@lib/authReturn";
import { useStore } from "@store/useStore";
import {
  GoogleSignin,
  isErrorWithCode,
  statusCodes,
} from "@react-native-google-signin/google-signin";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Apple 4.8: el botón «Continuar con Apple» entra aquí (solo iOS) cuando se active; proyecto aparte.
const APPLE_SIGN_IN_ENABLED = false;

export default function LoginScreen() {
  const { t } = useTranslation();

  useEffect(() => {
    if (Platform.OS !== "web") {
      GoogleSignin.configure({
        webClientId:
          "721182632268-41uhb3lj14scl6i0de3ickrdp3as7fuh.apps.googleusercontent.com",
        iosClientId:
          "721182632268-5jbumntlanoqemr9ft2qf2undj7c1tor.apps.googleusercontent.com",
        offlineAccess: true,
        forceCodeForRefreshToken: true,
      });
    }
  }, []);


  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [emailOpen, setEmailOpen] = useState(false);

  const { mode, goal: g, next } = useLocalSearchParams<{ mode?: string; goal?: string; next?: string }>();
  const welcome = mode === "welcome";
  const goal = isGoal(g) ? g : null;

  const explore = () => router.replace({ pathname: "/(tabs)/decks", params: { tab: "community" } });
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace((safeNext(next) ?? "/(tabs)") as never);
  const leave = () => {
    if (!welcome) return goBack();
    router.replace("/(tabs)");
    const r = goal ? goalRoute(goal) : null;
    if (r) setTimeout(() => router.push(r as never), 0);
  };

  // La salida tras entrar la decide esta pantalla (correo, Google nativo o «ya tenía sesión»).
  const session = useStore((st) => st.session);
  const left = useRef(false);
  useEffect(() => {
    if (session && !left.current) {
      left.current = true;
      leave();
    }
  }, [session]);

  // Android: en la bienvenida, Atrás es «Explorar sin cuenta».
  useEffect(() => {
    if (!welcome) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      explore();
      return true;
    });
    return () => sub.remove();
  }, [welcome]);

  async function handleAuth() {
    if (!email || !password) {
      Alert.alert(t("common.error"), t("auth.fillAll"));
      return;
    }

    setLoading(true);
    try {
      const sess = isLogin ? await signInWithPassword(email, password) : await signUp(email, password);
      if (!isLogin && !sess) Alert.alert(t("common.success"), t("auth.checkEmail"));
    } catch (error: any) {
      Alert.alert(t("common.error"), error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    if (Platform.OS === "web") {
      try {
        savePendingReturn(
          welcome ? { welcome: true, goal: goal ?? undefined } : { next: safeNext(next) ?? undefined },
        );
        await startGoogleWeb();
      } catch (error: any) {
        Alert.alert(t("common.error"), error.message);
      }
      return;
    }

    setLoading(true);
    try {
      await GoogleSignin.hasPlayServices();
      console.log('hasPlayServices')
      const userInfo = await GoogleSignin.signIn();
      console.log('userInfo', userInfo)
      if (userInfo.data?.idToken) {
        await signInWithGoogleIdToken(userInfo.data.idToken);
      } else {
        throw new Error("no ID token present!");
      }
    } catch (error: any) {
      console.log('error', error)
      if (isErrorWithCode(error)) {
        switch (error.code) {
          case statusCodes.SIGN_IN_CANCELLED:
            // user cancelled the login flow
            break;
          case statusCodes.IN_PROGRESS:
            // operation (e.g. sign in) is in progress already
            break;
          case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
            // play services not available or outdated
            Alert.alert(t("common.error"), "Play services not available");
            break;
          default:
            // some other error happened
            Alert.alert(t("common.error"), error.message);
        }
      } else {
        // an error that's not related to google sign in occurred
        Alert.alert(t("common.error"), error.message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ gestureEnabled: !welcome }} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "android" ? 10 : 0}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.column}>
            {!welcome && (
              <View style={styles.header}>
                <TouchableOpacity
                  onPress={goBack}
                  style={styles.backButton}
                  accessibilityRole="button"
                  accessibilityLabel={t("common.back")}
                  testID="auth-close"
                >
                  <Ionicons name="close" size={24} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.authHeader}>
              <LogoWithBackground style={{ marginBottom: 20 }} />
              <Text style={styles.authTitle}>{emailOpen && isLogin ? t("auth.welcomeBack") : t("auth.account.title")}</Text>
              <Text style={styles.authSubtitle}>
                {emailOpen && isLogin ? t("auth.signInSubtitle") : t(`auth.account.body.${welcome && goal ? goal : "home"}`)}
              </Text>
            </View>

            <View style={styles.authForm}>
              <Button
                variant="google"
                title={t("auth.continueGoogle")}
                icon="logo-google"
                size="lg"
                onPress={handleGoogleLogin}
                style={{ marginBottom: 12 }}
                testID="auth-google"
              />

              {APPLE_SIGN_IN_ENABLED && null}

              <Button
                variant="outline"
                title={t("auth.account.continueEmail")}
                icon="mail-outline"
                size="lg"
                onPress={() => {
                  setEmailOpen(true);
                  setIsLogin(false);
                }}
                testID="auth-email"
              />

              {emailOpen && (
                <View style={{ marginTop: 20 }}>
                  <Input
                    label={t("auth.email")}
                    placeholder="email@example.com"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    leftIcon="mail-outline"
                  />

                  <Input
                    label={t("auth.password")}
                    placeholder="••••••••"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    leftIcon="lock-closed-outline"
                  />

                  <Button
                    title={isLogin ? t("auth.signIn") : t("auth.createAccount")}
                    onPress={handleAuth}
                    loading={loading}
                    style={{ marginTop: 12, shadowOpacity: 0, elevation: 0, boxShadow: "none" } as any}
                  />

                  <TouchableOpacity style={styles.toggleButton} onPress={() => setIsLogin(!isLogin)}>
                    <Text style={styles.toggleText}>
                      {isLogin ? t("auth.signUpPrompt") : t("auth.signInPrompt")}
                      <Text style={styles.toggleHighlight}>
                        {isLogin ? t("auth.signUpLink") : t("auth.logInLink")}
                      </Text>
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {!(emailOpen && isLogin) && (
                <TouchableOpacity
                  style={styles.linkButton}
                  onPress={() => {
                    setEmailOpen(true);
                    setIsLogin(true);
                  }}
                  hitSlop={12}
                  testID="auth-have-account"
                >
                  <Text style={styles.linkText}>{t("auth.account.haveAccount")}</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.linkButton}
                onPress={welcome ? explore : goBack}
                hitSlop={12}
                testID="auth-explore"
              >
                <Text style={[styles.linkText, styles.linkStrong]}>
                  {welcome ? t("auth.account.explore") : t("auth.account.notNow")}
                </Text>
              </TouchableOpacity>
              <LegalLine />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: "center",
      padding: 24,
      paddingBottom: 48,
    },
    column: {
      width: "100%",
      maxWidth: 420,
      alignSelf: "center",
    },
    header: {
      alignItems: "flex-end",
      marginBottom: 20,
    },
    backButton: {
      padding: 8,
      backgroundColor: colors.surface,
      borderRadius: 20,
    },
    authHeader: {
      alignItems: "center",
      marginBottom: 28,
    },
    authTitle: {
      fontFamily: "Outfit_700Bold",
      fontSize: 28,
      lineHeight: 34,
      letterSpacing: -0.6,
      color: colors.text,
      textAlign: "center",
      marginBottom: 8,
    },
    authSubtitle: {
      fontFamily: "Outfit_400Regular",
      fontSize: 16,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 23,
      paddingHorizontal: 8,
    },
    authForm: {
      width: "100%",
    },
    toggleButton: {
      marginTop: 24,
      alignItems: "center",
    },
    toggleText: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
    },
    toggleHighlight: {
      color: colors.info,
      fontWeight: "700",
    },
    linkButton: {
      marginTop: 20,
      alignItems: "center",
      paddingVertical: 4,
    },
    linkText: {
      fontSize: 16,
      color: colors.text,
      textDecorationLine: "underline",
    },
    linkStrong: {
      fontWeight: "600",
    },
  });

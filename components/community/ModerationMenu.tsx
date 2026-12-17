import { CustomAlert } from "@components/modals/CustomAlert";
import { ReportSheet } from "@components/community/ReportSheet";
import { AnimatedBottomSheet } from "@components/ui/AnimatedBottomSheet";
import { BottomSheetHeader } from "@components/ui/BottomSheetHeader";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useGoLogin } from "@hooks/useGoLogin";
import { useTheme } from "@hooks/useThemeColor";
import { ReportReason, SocialService } from "@services/SocialService";
import { useStore } from "@store/useStore";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface ModerationMenuProps {
  /** Si viene, se puede reportar ese mazo público. */
  deck?: { id: string; title: string };
  person: { id: string; name: string };
  /** Se llama tras bloquear a la persona. */
  onBlocked?: () => void;
  testID?: string;
  /** Sobre fondos oscuros del encabezado de la persona. */
  onHero?: boolean;
}

/** Botón «⋯» que abre Reportar y Bloquear para un mazo público o una persona. Oculto si el dueño eres tú. */
export function ModerationMenu({ deck, person, onBlocked, testID, onHero }: ModerationMenuProps) {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const session = useStore((s) => s.session);
  const bumpCommunity = useStore((s) => s.bumpCommunity);
  const goLogin = useGoLogin();
  const [menu, setMenu] = useState(false);
  const [report, setReport] = useState<"deck" | "profile" | null>(null);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [thanks, setThanks] = useState(false);

  if (session?.user?.id && session.user.id === person.id) return null;

  const run = (action: () => void) => {
    setMenu(false);
    if (!session) return goLogin();
    action();
  };

  const doBlock = async () => {
    setConfirmBlock(false);
    try {
      await SocialService.block(person.id);
      bumpCommunity();
      onBlocked?.();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <>
      <TouchableOpacity
        style={styles.button}
        onPress={() => setMenu(true)}
        accessibilityRole="button"
        accessibilityLabel={t("store.moderation.more")}
        testID={testID ?? "moderation-menu"}
      >
        <Ionicons name="ellipsis-horizontal" size={20} color={onHero ? colors.white : colors.textSecondary} />
      </TouchableOpacity>

      <AnimatedBottomSheet visible={menu} onClose={() => setMenu(false)}>
        {(close) => (
          <View>
            <BottomSheetHeader title={t("store.moderation.menuTitle")} onClose={close} />
            {deck ? (
              <Option icon="flag-outline" label={t("store.moderation.reportDeck")} onPress={() => run(() => setReport("deck"))} styles={styles} colors={colors} testID="moderation-report-deck" />
            ) : null}
            <Option icon="flag-outline" label={t("store.moderation.reportPerson")} onPress={() => run(() => setReport("profile"))} styles={styles} colors={colors} testID="moderation-report-person" />
            <Option icon="ban-outline" label={t("store.moderation.block", { name: person.name })} onPress={() => run(() => setConfirmBlock(true))} styles={styles} colors={colors} testID="moderation-block" />
          </View>
        )}
      </AnimatedBottomSheet>

      <ReportSheet
        visible={report !== null}
        onClose={() => setReport(null)}
        title={report === "deck" ? t("store.moderation.reportDeck") : t("store.moderation.reportPerson")}
        onSubmit={async (reason: ReportReason, note: string) => {
          if (report === "deck" && deck) await SocialService.report("deck", deck.id, reason, note);
          else await SocialService.report("profile", person.id, reason, note);
          setReport(null);
          setThanks(true);
        }}
      />

      <CustomAlert
        visible={confirmBlock}
        type="warning"
        title={t("store.moderation.blockConfirmTitle", { name: person.name })}
        message={t("store.moderation.blockConfirmBody")}
        onClose={() => setConfirmBlock(false)}
        onConfirm={doBlock}
        confirmText={t("store.moderation.blockConfirmYes")}
        cancelText={t("common.cancel")}
      />
      <CustomAlert
        visible={thanks}
        type="success"
        title={t("store.moderation.thanksTitle")}
        message={t("store.moderation.thanksBody")}
        onClose={() => setThanks(false)}
      />
    </>
  );
}

function Option({ icon, label, onPress, styles, colors, testID }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; styles: ReturnType<typeof createStyles>; colors: typeof Colors.light; testID?: string }) {
  return (
    <TouchableOpacity style={styles.option} onPress={onPress} accessibilityRole="button" testID={testID}>
      <Ionicons name={icon} size={20} color={colors.text} />
      <Text style={styles.optionText}>{label}</Text>
    </TouchableOpacity>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    button: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
    option: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingVertical: 8 },
    optionText: { flex: 1, color: colors.text, fontSize: 16, fontWeight: "600" },
  });

import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Field, InlineError } from "../../src/components/ui";
import { useAuth } from "../../src/auth/AuthProvider";
import { errorMessage } from "../../src/api/client";
import { type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

export default function VerifyScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { email } = useLocalSearchParams<{ email?: string }>();
  const { verifyEmail, resendVerification, busy } = useAuth();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [done, setDone] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function submit() {
    setError(null);
    if (!email) return setError("Open the verification link from registration again.");
    if (!/^\d{6}$/.test(code)) return setError("Enter the 6-digit code from your email.");
    const result = await verifyEmail(email, code);
    if (!result.ok) return setError(errorMessage({ error: result.code }));
    setDone(true);
  }

  async function resend() {
    if (!email) return;
    setError(null);
    const result = await resendVerification(email);
    if (!result.ok) return setError(errorMessage({ error: result.code }));
    setSent(true);
    setCooldown(30);
  }

  if (done) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <View style={styles.successMark}><Text style={styles.successMarkText}>✓</Text></View>
          <Text style={styles.successTitle}>Email verified.</Text>
          <Text style={styles.successBody}>Your account is active. Sign in to complete your member profile.</Text>
          <Button label="Sign in" onPress={() => router.replace({ pathname: "/(auth)/login", params: { verified: "1", email } })} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.eyebrow}>One more step</Text>
          <Text style={styles.title}>Check your email.</Text>
          <Text style={styles.intro}>
            We sent a 6-digit code to <Text style={styles.email}>{email ?? "your email address"}</Text>. Enter it below to activate your account.
          </Text>
          <InlineError message={error} />
          {sent ? <View style={styles.notice}><Text style={styles.noticeText}>A new code is on its way.</Text></View> : null}
          <Field
            label="Verification code"
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            placeholder="000000"
            maxLength={6}
            style={styles.codeInput}
          />
          <Button label="Verify email" onPress={() => void submit()} loading={busy} />
          <View style={styles.resendRow}>
            <Text style={styles.resendText}>Didn&apos;t get it?</Text>
            <Button label={cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"} onPress={() => void resend()} variant="ghost" disabled={cooldown > 0} style={styles.resendButton} />
          </View>
          <Link href="/(auth)/login" style={styles.link}>Back to sign in</Link>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 24, paddingTop: 36, paddingBottom: 48 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 28, gap: 12 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.pink },
  title: { marginTop: 8, fontSize: 38, lineHeight: 42, fontWeight: "800", letterSpacing: -1.6, color: colors.ink },
  intro: { marginTop: 12, marginBottom: 22, fontSize: 14, lineHeight: 22, color: colors.muted },
  email: { color: colors.ink, fontWeight: "800" },
  codeInput: { fontSize: 28, letterSpacing: 12, textAlign: "center", fontWeight: "800" },
  notice: { backgroundColor: colors.greenWash, borderRadius: 12, padding: 12, marginBottom: 14 },
  noticeText: { color: colors.green, fontSize: 12, fontWeight: "700" },
  resendRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: 14, gap: 2 },
  resendText: { fontSize: 12, color: colors.muted },
  resendButton: { minHeight: 36, paddingHorizontal: 10 },
  link: { marginTop: 24, textAlign: "center", color: colors.pink, fontSize: 12, fontWeight: "800" },
  successMark: { width: 68, height: 68, borderRadius: 34, backgroundColor: colors.green, alignItems: "center", justifyContent: "center" },
  successMarkText: { color: colors.white, fontSize: 32, fontWeight: "900" },
  successTitle: { fontSize: 30, fontWeight: "800", letterSpacing: -1, color: colors.ink },
  successBody: { fontSize: 13, lineHeight: 20, color: colors.muted, textAlign: "center", marginBottom: 8 },
  });
}

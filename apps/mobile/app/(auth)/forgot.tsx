import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from "react-native";
import { Link, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Field, InlineError } from "../../src/components/ui";
import { apiFetch, errorMessage } from "../../src/api/client";
import { type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

export default function ForgotScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    if (!email.trim()) return setError("Enter your email address.");
    setBusy(true);
    try {
      const result = await apiFetch<{ error?: string }>("/auth/forgot-password", { method: "POST", body: { email: email.trim().toLowerCase() } });
      if (!result.ok) return setError(errorMessage(result.data));
      setSent(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.eyebrow}>Account recovery</Text>
          <Text style={styles.title}>Reset your password.</Text>
          <Text style={styles.intro}>Enter your account email. We will send a secure reset link.</Text>
          <InlineError message={error} />
          {sent ? (
            <Text style={styles.notice}>
              If that email belongs to an account, a reset link is on its way. Open the link on a browser, then return here to sign in.
            </Text>
          ) : null}
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" textContentType="emailAddress" placeholder="you@example.com" />
          <Button label="Send reset link" onPress={() => void submit()} loading={busy} />
          <Button label="I have a reset token" onPress={() => router.push("/(auth)/reset")} variant="secondary" style={{ marginTop: 12 }} />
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
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.pink },
  title: { marginTop: 8, fontSize: 38, lineHeight: 42, fontWeight: "800", letterSpacing: -1.6, color: colors.ink },
  intro: { marginTop: 12, marginBottom: 22, fontSize: 14, lineHeight: 22, color: colors.muted },
  notice: { backgroundColor: colors.greenWash, borderRadius: 12, padding: 12, marginBottom: 16, color: colors.green, fontSize: 12, lineHeight: 18, fontWeight: "600" },
  link: { marginTop: 24, textAlign: "center", color: colors.pink, fontSize: 12, fontWeight: "800" },
  });
}

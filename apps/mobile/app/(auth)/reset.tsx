import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from "react-native";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Field, InlineError } from "../../src/components/ui";
import { apiFetch, errorMessage } from "../../src/api/client";
import { type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

export default function ResetScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{ token?: string }>();
  const router = useRouter();
  const [token, setToken] = useState(params.token ?? "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    if (!token.trim()) return setError("Paste the reset token from your email.");
    if (password.length < 10) return setError("Use a password with at least 10 characters.");
    if (password !== confirm) return setError("The passwords do not match.");
    setBusy(true);
    try {
      const result = await apiFetch<{ error?: string }>("/auth/reset-password", { method: "POST", body: { token: token.trim(), newPassword: password } });
      if (!result.ok) return setError(errorMessage(result.data));
      router.replace({ pathname: "/(auth)/login", params: { verified: "1" } });
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.eyebrow}>Account recovery</Text>
          <Text style={styles.title}>Choose a new password.</Text>
          <InlineError message={error} />
          <Field label="Reset token" value={token} onChangeText={setToken} autoCapitalize="none" autoCorrect={false} placeholder="Paste the token from your email" />
          <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry textContentType="newPassword" placeholder="At least 10 characters" />
          <Field label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry textContentType="newPassword" placeholder="Repeat the new password" />
          <Button label="Reset password" onPress={() => void submit()} loading={busy} />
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
  title: { marginTop: 8, marginBottom: 22, fontSize: 38, lineHeight: 42, fontWeight: "800", letterSpacing: -1.6, color: colors.ink },
  link: { marginTop: 24, textAlign: "center", color: colors.pink, fontSize: 12, fontWeight: "800" },
  });
}

import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Field, InlineError } from "../../src/components/ui";
import { useAuth } from "../../src/auth/AuthProvider";
import { errorMessage } from "../../src/api/client";
import { type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

export default function RegisterScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { register, busy } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    if (!name.trim() || !username.trim() || !email.trim()) return setError("Complete your name, username and email.");
    if (password.length < 10) return setError("Use a password with at least 10 characters.");
    if (password !== confirm) return setError("The passwords do not match.");
    if (!accepted) return setError("Accept the community guidelines to continue.");
    const result = await register({ name: name.trim(), username: username.trim(), email: email.trim().toLowerCase(), password });
    if (!result.ok) return setError(errorMessage({ error: result.code }));
    router.push({ pathname: "/(auth)/verify", params: { email: email.trim().toLowerCase() } });
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.heading}>
            <Text style={styles.eyebrow}>Join the fellowship</Text>
            <Text style={styles.title}>Create your account.</Text>
            <Text style={styles.intro}>General membership activates immediately. Unit and family membership still need the relevant leader&apos;s approval.</Text>
          </View>
          <InlineError message={error} />
          <Field label="Full name" value={name} onChangeText={setName} autoCapitalize="words" placeholder="e.g. Grace Musa" />
          <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} placeholder="grace_m" hint="3–30 letters, numbers or underscores." />
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" textContentType="emailAddress" placeholder="you@example.com" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry textContentType="newPassword" placeholder="At least 10 characters" />
          <Field label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry textContentType="newPassword" placeholder="Repeat your password" />
          <Pressable onPress={() => setAccepted((value) => !value)} style={styles.checkRow}>
            <View style={[styles.checkbox, accepted ? styles.checkboxOn : null]}>{accepted ? <Text style={styles.checkMark}>✓</Text> : null}</View>
            <Text style={styles.checkText}>I agree to the community guidelines and privacy notice.</Text>
          </Pressable>
          <Button label="Create account" onPress={() => void submit()} loading={busy} />
          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <Link href="/(auth)/login" style={styles.linkStrong}>Sign in</Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 24, paddingBottom: 48 },
  heading: { marginTop: 20, marginBottom: 24 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.pink },
  title: { marginTop: 6, fontSize: 38, lineHeight: 42, fontWeight: "800", letterSpacing: -1.6, color: colors.ink },
  intro: { marginTop: 10, fontSize: 13, lineHeight: 21, color: colors.muted },
  checkRow: { flexDirection: "row", gap: 10, alignItems: "flex-start", marginBottom: 18 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: "#11101655", alignItems: "center", justifyContent: "center", marginTop: 1 },
  checkboxOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  checkMark: { color: colors.white, fontSize: 13, fontWeight: "900" },
  checkText: { flex: 1, fontSize: 12, lineHeight: 18, color: colors.muted },
  footer: { flexDirection: "row", gap: 6, justifyContent: "center", marginTop: 24, alignItems: "center" },
  footerText: { color: colors.muted, fontSize: 12 },
  linkStrong: { color: colors.pink, fontSize: 13, fontWeight: "900" },
  });
}

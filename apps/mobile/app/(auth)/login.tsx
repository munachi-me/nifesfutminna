import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Field, InlineError } from "../../src/components/ui";
import { useAuth } from "../../src/auth/AuthProvider";
import { errorMessage } from "../../src/api/client";
import { type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

export default function LoginScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { login, busy } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ verified?: string; email?: string }>();
  const [identifier, setIdentifier] = useState(params.email ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    if (!identifier.trim() || !password) {
      setError("Enter your email or username and password.");
      return;
    }
    const result = await login(identifier.trim(), password);
    if (result.ok) return;
    if (result.code === "EMAIL_NOT_VERIFIED") {
      router.push({ pathname: "/(auth)/verify", params: { email: result.email ?? identifier.trim() } });
      return;
    }
    setError(errorMessage({ error: result.code }));
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}><Text style={styles.brandMarkText}>N</Text></View>
            <View>
              <Text style={styles.brandName}>NIFES FUTMinna</Text>
              <Text style={styles.brandTag}>Students reaching students for Christ</Text>
            </View>
          </View>

          <View style={styles.heading}>
            <Text style={styles.eyebrow}>Member portal</Text>
            <Text style={styles.title}>Welcome back.</Text>
            <Text style={styles.intro}>Sign in to your campus, unit, family and the people you fellowship with.</Text>
          </View>

          {params.verified ? (
            <View style={styles.notice}><Text style={styles.noticeText}>Email verified. Sign in to continue.</Text></View>
          ) : null}
          <InlineError message={error} />

          <Field
            label="Email or username"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="username"
            value={identifier}
            onChangeText={setIdentifier}
            placeholder="you@example.com"
          />
          <Field
            label="Password"
            secureTextEntry
            textContentType="password"
            value={password}
            onChangeText={setPassword}
            placeholder="Your password"
            onSubmitEditing={() => void submit()}
          />
          <View style={styles.forgotRow}>
            <Link href="/(auth)/forgot" style={styles.link}>Forgot password?</Link>
          </View>

          <Button label="Sign in" onPress={() => void submit()} loading={busy} />

          <View style={styles.footer}>
            <Text style={styles.footerText}>New to the fellowship?</Text>
            <Link href="/(auth)/register" style={styles.linkStrong}>Create an account</Link>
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
  brandRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8 },
  brandMark: { width: 46, height: 46, borderRadius: 15, backgroundColor: colors.ink, alignItems: "center", justifyContent: "center" },
  brandMarkText: { color: colors.white, fontSize: 22, fontWeight: "900" },
  brandName: { fontSize: 16, fontWeight: "800", color: colors.ink, letterSpacing: -0.3 },
  brandTag: { fontSize: 10, color: colors.muted, marginTop: 1 },
  heading: { marginTop: 44, marginBottom: 24 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.pink },
  title: { marginTop: 6, fontSize: 42, lineHeight: 46, fontWeight: "800", letterSpacing: -1.8, color: colors.ink },
  intro: { marginTop: 10, fontSize: 14, lineHeight: 22, color: colors.muted, maxWidth: 330 },
  notice: { backgroundColor: colors.greenWash, borderRadius: 12, padding: 12, marginBottom: 14 },
  noticeText: { color: colors.green, fontSize: 12, fontWeight: "700" },
  forgotRow: { alignItems: "flex-end", marginBottom: 20, marginTop: -4 },
  link: { color: colors.pink, fontSize: 12, fontWeight: "800" },
  linkStrong: { color: colors.pink, fontSize: 13, fontWeight: "900" },
  footer: { flexDirection: "row", gap: 6, justifyContent: "center", marginTop: 24, alignItems: "center" },
  footerText: { color: colors.muted, fontSize: 12 },
  });
}

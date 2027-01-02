import "react-native-gesture-handler";
import { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Text, View } from "react-native";
import { AuthProvider, useAuth } from "../src/auth/AuthProvider";
import { PushProvider } from "../src/push/PushProvider";
import { Button, LoadingScreen } from "../src/components/ui";
import { ThemeProvider, useTheme } from "../src/theme-context";

function AuthGate({ children }: { children: React.ReactNode }) {
  const { ready, token, user, sessionError, refresh } = useAuth();
  const { colors } = useTheme();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;
    const inAuth = segments[0] === "(auth)";
    if (!token) {
      if (!inAuth) router.replace("/(auth)/login");
      return;
    }
    if (!user) return;
    if (!user.onboardingCompletedAt || !user.hasPhoto) {
      if (segments[0] !== "onboarding") router.replace("/onboarding");
      return;
    }
    if (inAuth || segments[0] === "onboarding" || segments[0] === undefined) {
      router.replace("/(tabs)");
    }
  }, [ready, router, segments, token, user]);

  if (!ready) return <LoadingScreen />;
  if (token && !user && sessionError) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, backgroundColor: colors.paper, gap: 16 }}>
        <Text style={{ fontSize: 22, fontWeight: "800", color: colors.ink, textAlign: "center" }}>We could not reach the fellowship server.</Text>
        <Text style={{ fontSize: 13, lineHeight: 20, color: colors.muted, textAlign: "center" }}>
          Check your internet connection. Your sign-in is still saved on this device.
        </Text>
        <Button label="Try again" onPress={() => void refresh()} />
      </View>
    );
  }
  if (token && !user) return <LoadingScreen label="Restoring your session…" />;
  return <>{children}</>;
}

function ThemedApp() {
  const { resolved, colors } = useTheme();
  return (
    <>
      <StatusBar style={resolved === "dark" ? "light" : "dark"} />
      <AuthGate>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }} />
      </AuthGate>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <PushProvider>
              <ThemedApp />
            </PushProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

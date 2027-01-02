import { Link, Stack } from "expo-router";
import { Text, View } from "react-native";
import { useTheme } from "../src/theme-context";

export default function NotFound() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, backgroundColor: colors.paper, gap: 12 }}>
      <Stack.Screen options={{ title: "Not found" }} />
      <Text style={{ fontSize: 28, fontWeight: "800", color: colors.ink }}>Page not found</Text>
      <Link href="/(tabs)" style={{ color: colors.pink, fontWeight: "800" }}>Back to the app</Link>
    </View>
  );
}

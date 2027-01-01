import { Alert, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme";

const GITHUB_PROFILE = "https://github.com/munachi-me";

export function DeveloperAttribution() {
  async function openGitHub() {
    try {
      await Linking.openURL(GITHUB_PROFILE);
    } catch {
      Alert.alert("Unable to open GitHub", "Visit github.com/munachi-me in your browser.");
    }
  }

  return (
    <View style={styles.row}>
      <Text style={styles.text}>Developed by Munachi · </Text>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="GitHub profile for Munachi (opens in your browser)"
        accessibilityHint="Opens github.com in your browser"
        focusable
        hitSlop={8}
        onPress={() => void openGitHub()}
        style={({ pressed }) => [styles.linkButton, pressed ? styles.pressed : null]}
      >
        <Text style={styles.link}>GitHub</Text>
        <Ionicons name="open-outline" size={12} color={colors.muted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 2, paddingTop: 4 },
  text: { color: colors.muted, fontSize: 11, lineHeight: 17 },
  linkButton: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 2, paddingVertical: 4 },
  link: { color: colors.inkSoft, fontSize: 11, lineHeight: 17, fontWeight: "700", textDecorationLine: "underline" },
  pressed: { opacity: 0.65 },
});

import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useTheme } from "../../src/theme-context";

export default function TabsLayout() {
  const { colors } = useTheme();
  const iconColor = (color: unknown) => (typeof color === "string" ? color : colors.brand);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.line,
          height: 82,
          paddingTop: 8,
          paddingBottom: 20,
        },
        tabBarLabelStyle: { fontSize: 9, fontWeight: "800", letterSpacing: 0.2 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" color={iconColor(color)} size={size} /> }} />
      <Tabs.Screen name="community" options={{ title: "Community", tabBarIcon: ({ color, size }) => <Ionicons name="people-outline" color={iconColor(color)} size={size} /> }} />
      <Tabs.Screen name="attendance" options={{ title: "Attendance", tabBarIcon: ({ color, size }) => <Ionicons name="qr-code-outline" color={iconColor(color)} size={size} /> }} />
      <Tabs.Screen name="announcements" options={{ title: "Notices", tabBarIcon: ({ color, size }) => <Ionicons name="megaphone-outline" color={iconColor(color)} size={size} /> }} />
      <Tabs.Screen name="more" options={{ title: "More", tabBarIcon: ({ color, size }) => <Ionicons name="grid-outline" color={iconColor(color)} size={size} /> }} />
      <Tabs.Screen name="birthdays" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="profile" options={{ href: null }} />
    </Tabs>
  );
}

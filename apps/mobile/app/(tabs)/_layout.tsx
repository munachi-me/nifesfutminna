import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { colors } from "../../src/theme";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.pink,
        tabBarInactiveTintColor: "#8b8590",
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: "#1110161a",
          height: 84,
          paddingTop: 8,
          paddingBottom: 22,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: "800", letterSpacing: 0.2 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" color={(color ?? colors.muted) as string} size={size} /> }} />
      <Tabs.Screen name="community" options={{ title: "Community", tabBarIcon: ({ color, size }) => <Ionicons name="people-outline" color={(color ?? colors.muted) as string} size={size} /> }} />
      <Tabs.Screen name="birthdays" options={{ title: "Birthdays", tabBarIcon: ({ color, size }) => <Ionicons name="gift-outline" color={(color ?? colors.muted) as string} size={size} /> }} />
      <Tabs.Screen name="notifications" options={{ title: "Inbox", tabBarIcon: ({ color, size }) => <Ionicons name="notifications-outline" color={(color ?? colors.muted) as string} size={size} /> }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" color={(color ?? colors.muted) as string} size={size} /> }} />
    </Tabs>
  );
}

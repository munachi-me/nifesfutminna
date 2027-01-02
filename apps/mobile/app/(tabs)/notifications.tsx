import { useCallback, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Badge, Button, EmptyState, InlineError, Page, Segmented } from "../../src/components/ui";
import { useAuth } from "../../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../../src/api/client";
import type { MobileNotification, MobileNotificationResponse } from "../../src/types";
import { type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

function timeAgo(value: string) {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function routeForLink(link: string | null) {
  if (!link) return "/(tabs)/notifications" as const;
  try {
    const path = new URL(link, "https://nifesfutminna.com.ng").pathname;
    if (path === "/dashboard") return "/(tabs)" as const;
    if (path === "/birthdays") return "/(tabs)/birthdays" as const;
    if (path === "/settings") return "/settings" as const;
    if (path === "/attendance") return "/attendance" as const;
    if (path === "/families" || path === "/units") return "/(tabs)/community" as const;
    if (path.startsWith("/admin")) return "/admin" as const;
  } catch {
    return "/(tabs)/notifications" as const;
  }
  return "/(tabs)/notifications" as const;
}

export default function NotificationsScreen() {
  const { token } = useAuth();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [data, setData] = useState<MobileNotificationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const result = await apiFetch<MobileNotificationResponse>(`/notifications?filter=${filter}`, { token });
    if (result.ok) {
      setData(result.data);
      setError(null);
    } else {
      setError(errorMessage(result.data));
    }
  }, [filter, token]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function markAll() {
    if (!token) return;
    setBusy(true);
    await apiFetch("/notifications/read-all", { method: "POST", token });
    setBusy(false);
    await load();
  }

  async function open(notification: MobileNotification) {
    if (token && !notification.readAt) {
      await apiFetch(`/notifications/${notification.id}/read`, { method: "POST", token }).catch(() => undefined);
    }
    router.push(routeForLink(notification.link));
  }

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.brand} />}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>Updates</Text>
          <Text style={styles.title}>Inbox.</Text>
        </View>
        <Pressable onPress={() => void markAll()} disabled={busy || !data?.unread} style={[styles.iconButton, !data?.unread ? styles.iconDisabled : null]}>
          <Ionicons name="checkmark-done-outline" size={20} color={colors.ink} />
        </Pressable>
      </View>
      <Text style={styles.intro}>Membership decisions, announcements, programs and attendance notices appear here.</Text>
      <Segmented
        value={filter}
        onChange={(value) => setFilter(value)}
        options={[
          { value: "all", label: "All" },
          { value: "unread", label: `Unread${data?.unread ? ` (${data.unread})` : ""}` },
        ]}
      />
      <InlineError message={error} />

      <View style={styles.list}>
        {data?.notifications.length ? data.notifications.map((notification) => (
          <Pressable key={notification.id} onPress={() => void open(notification)} style={[styles.item, !notification.readAt ? styles.itemUnread : null]}>
            <View style={styles.itemTop}>
              <Badge label={notification.category.replaceAll("_", " ")} tone={notification.category === "SECURITY" ? "red" : notification.category === "BIRTHDAY" ? "pink" : "neutral"} />
              <Text style={styles.time}>{timeAgo(notification.createdAt)}</Text>
            </View>
            <Text style={styles.itemTitle}>{notification.title}</Text>
            <Text style={styles.itemBody} numberOfLines={3}>{notification.body}</Text>
            {!notification.readAt ? <View style={styles.unreadDot} /> : null}
          </Pressable>
        )) : <EmptyState title="Inbox clear" body="You have no notifications in this view." />}
      </View>
      <View style={{ height: 24 }} />
      <Button label="Refresh" variant="secondary" onPress={() => void refresh()} />
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 8, paddingBottom: 8 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.pink },
  title: { marginTop: 3, fontSize: 32, fontWeight: "800", letterSpacing: -1.2, color: colors.ink },
  iconButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  iconDisabled: { opacity: 0.4 },
  intro: { marginTop: 6, marginBottom: 14, fontSize: 12, lineHeight: 19, color: colors.muted },
  list: { marginTop: 12, gap: 8 },
  item: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14 },
  itemUnread: { borderColor: "#c2186f55", backgroundColor: "#fffafd" },
  itemTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  time: { fontSize: 9, fontWeight: "700", color: colors.muted },
  itemTitle: { marginTop: 7, fontSize: 15, fontWeight: "800", color: colors.ink },
  itemBody: { marginTop: 4, fontSize: 12, lineHeight: 18, color: colors.muted },
  unreadDot: { position: "absolute", top: 14, right: 12, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.pinkBright },
  });
}

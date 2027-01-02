import { useCallback, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Badge, Card, EmptyState, InlineError, Page } from "../../src/components/ui";
import { useAuth } from "../../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../../src/api/client";
import type { MobileAnnouncement } from "../../src/types";
import { type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

function date(value: string) {
  return new Date(value).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

export default function AnnouncementsScreen() {
  const { token, user } = useAuth();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const [items, setItems] = useState<MobileAnnouncement[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const result = await apiFetch<{ announcements: MobileAnnouncement[] }>("/announcements", { token });
    if (result.ok) {
      setItems(result.data.announcements);
      setError(null);
    } else {
      setError(errorMessage(result.data));
    }
  }, [token]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.brand} />}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Stay informed</Text>
          <Text style={styles.title}>Announcements.</Text>
        </View>
        {user?.permissions.includes("announcements:manage") ? (
          <Pressable onPress={() => router.push("/admin/announcements")} style={styles.adminButton}>
            <Ionicons name="shield-checkmark-outline" size={17} color={colors.brand} />
          </Pressable>
        ) : null}
      </View>
      <Text style={styles.intro}>Notices for your campus, units and family. Pinned items appear first.</Text>
      <InlineError message={error} />
      <View style={styles.list}>
        {items.length ? items.map((item) => (
          <Card key={item.id} style={styles.card}>
            <View style={styles.top}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              {item.isPinned ? <Badge label="Pinned" tone="pink" /> : null}
            </View>
            <Text style={styles.body}>{item.body}</Text>
            <View style={styles.metaRow}>
              <Text style={styles.meta}>{date(item.createdAt)}</Text>
              <Badge label={item.audience.replaceAll("_", " ")} tone="neutral" />
            </View>
          </Card>
        )) : <EmptyState title="No announcements" body="Campus, unit and family notices will appear here." />}
      </View>
      <View style={{ height: 24 }} />
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 8, paddingBottom: 8 },
  adminButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.pink },
  title: { marginTop: 2, fontSize: 32, fontWeight: "800", letterSpacing: -1.2, color: colors.ink },
  intro: { marginTop: 6, marginBottom: 14, fontSize: 12, lineHeight: 19, color: colors.muted },
  list: { gap: 8 },
  card: { padding: 15 },
  top: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  cardTitle: { flex: 1, fontSize: 16, fontWeight: "800", color: colors.ink },
  body: { marginTop: 8, fontSize: 13, lineHeight: 20, color: colors.inkSoft },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 },
  meta: { fontSize: 9, fontWeight: "700", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.6 },
  });
}

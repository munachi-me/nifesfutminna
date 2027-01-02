import { useCallback, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Badge, EmptyState, InlineError, Page, Segmented } from "../src/components/ui";
import { useAuth } from "../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../src/api/client";
import type { MobileBirthdayNotesResponse } from "../src/types";
import { type ThemeColors } from "../src/theme";
import { useTheme, useThemedStyles } from "../src/theme-context";

function timeAgo(value: string) {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function NotesScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [tab, setTab] = useState<"received" | "today">("received");
  const [data, setData] = useState<MobileBirthdayNotesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const result = await apiFetch<MobileBirthdayNotesResponse>("/birthday-notes", { token });
    if (result.ok) {
      setData(result.data);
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

  const notes = tab === "received" ? data?.received ?? [] : data?.today ?? [];

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.brand} />}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={20} color={colors.ink} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Celebration</Text>
          <Text style={styles.title}>Birthday notes.</Text>
        </View>
      </View>
      <Text style={styles.intro}>Notes sent to you, and notes written for today&apos;s celebrants. Expired notes disappear automatically.</Text>
      <View style={styles.summary}>
        <View style={styles.summaryItem}><Text style={styles.summaryValue}>{data?.summary.receivedUnread ?? 0}</Text><Text style={styles.summaryLabel}>Unread</Text></View>
        <View style={styles.summaryItem}><Text style={styles.summaryValue}>{data?.summary.receivedTotal ?? 0}</Text><Text style={styles.summaryLabel}>Received</Text></View>
        <View style={styles.summaryItem}><Text style={styles.summaryValue}>{data?.summary.todayTotal ?? 0}</Text><Text style={styles.summaryLabel}>Today</Text></View>
      </View>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "received", label: "For me" },
          { value: "today", label: "Today's celebrants" },
        ]}
      />
      <InlineError message={error} />
      <View style={styles.list}>
        {notes.length ? notes.map((note) => (
          <Pressable key={note.id} onPress={() => router.push({ pathname: "/note/[noteId]", params: { noteId: note.id } })} style={[styles.note, !note.readAt ? styles.unread : null]}>
            <View style={styles.noteTop}>
              <Text style={styles.sender}>{note.senderName ?? "Anonymous"}</Text>
              <Badge label={note.privacy === "CELEBRANT_ONLY" ? "Private" : note.privacy === "ANONYMOUS" ? "Anonymous" : "Public"} tone={note.privacy === "ANONYMOUS" ? "neutral" : "pink"} />
            </View>
            <Text style={styles.message} numberOfLines={3}>{note.message}</Text>
            <Text style={styles.time}>{timeAgo(note.createdAt)}{note.recipientName ? ` · for ${note.recipientName}` : ""}</Text>
            {!note.readAt ? <View style={styles.dot} /> : null}
          </Pressable>
        )) : <EmptyState title="No notes here" body={tab === "received" ? "Birthday notes from other members will appear here." : "No notes have been written for today's celebrants yet."} />}
      </View>
      <View style={{ height: 24 }} />
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 8, paddingBottom: 8 },
  back: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.pink },
  title: { marginTop: 2, fontSize: 32, fontWeight: "800", letterSpacing: -1.2, color: colors.ink },
  intro: { marginTop: 6, marginBottom: 14, fontSize: 12, lineHeight: 19, color: colors.muted },
  summary: { flexDirection: "row", gap: 8, marginBottom: 12 },
  summaryItem: { flex: 1, backgroundColor: colors.white, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 12, alignItems: "center" },
  summaryValue: { fontSize: 22, fontWeight: "800", color: colors.ink },
  summaryLabel: { fontSize: 9, fontWeight: "800", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.8, marginTop: 2 },
  list: { marginTop: 12, gap: 8 },
  note: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14 },
  unread: { borderColor: "#c2186f55", backgroundColor: "#fffafd" },
  noteTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  sender: { fontSize: 13, fontWeight: "800", color: colors.ink },
  message: { marginTop: 7, fontSize: 13, lineHeight: 20, color: colors.inkSoft },
  time: { marginTop: 8, fontSize: 9, color: colors.muted, fontWeight: "600" },
  dot: { position: "absolute", top: 14, right: 12, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.pinkBright },
  });
}

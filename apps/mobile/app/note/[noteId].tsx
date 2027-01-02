import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Badge, Card, InlineError, Page } from "../../src/components/ui";
import { useAuth } from "../../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../../src/api/client";
import type { MobileBirthdayNote } from "../../src/types";
import { type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

export default function NoteScreen() {
  const { noteId } = useLocalSearchParams<{ noteId: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [note, setNote] = useState<MobileBirthdayNote | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !noteId) return;
    const result = await apiFetch<{ note: MobileBirthdayNote }>(`/birthday-notes/${noteId}`, { token });
    if (result.ok) setNote(result.data.note);
    else setError(errorMessage(result.data));
  }, [noteId, token]);

  useEffect(() => { void load(); }, [load]);

  return (
    <Page>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={20} color={colors.ink} /></Pressable>
        <Text style={styles.eyebrow}>Birthday note</Text>
      </View>
      <InlineError message={error} />
      {note ? (
        <Card style={styles.card}>
          <Badge label={note.privacy === "CELEBRANT_ONLY" ? "Private" : note.privacy === "ANONYMOUS" ? "Anonymous" : "Public"} tone="pink" />
          <Text style={styles.message}>{note.message}</Text>
          <Text style={styles.sender}>— {note.senderName ?? "Anonymous"}</Text>
          <Text style={styles.meta}>{new Date(note.createdAt).toLocaleString()}</Text>
        </Card>
      ) : <Text style={styles.loading}>Opening note…</Text>}
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 8, paddingBottom: 8 },
  back: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.pink },
  card: { marginTop: 12, padding: 20 },
  message: { marginTop: 14, fontSize: 18, lineHeight: 28, color: colors.ink, fontWeight: "600" },
  sender: { marginTop: 18, fontSize: 13, fontWeight: "800", color: colors.pink },
  meta: { marginTop: 4, fontSize: 10, color: colors.muted },
  loading: { marginTop: 20, fontSize: 13, color: colors.muted },
  });
}

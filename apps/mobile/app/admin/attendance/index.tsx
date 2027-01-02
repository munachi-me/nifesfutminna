import { useCallback, useState } from "react";
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Badge, Button, Card, EmptyState, Field, InlineError, Page } from "../../../src/components/ui";
import { useAuth } from "../../../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../../../src/api/client";
import type { MobileAdminAttendanceResponse } from "../../../src/types";
import { radius, type ThemeColors } from "../../../src/theme";
import { useTheme, useThemedStyles } from "../../../src/theme-context";

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 8, paddingBottom: 8 },
    back: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
    eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.6, textTransform: "uppercase", color: colors.pink },
    title: { marginTop: 2, fontSize: 30, fontWeight: "800", letterSpacing: -1, color: colors.ink },
    intro: { marginTop: 6, marginBottom: 14, fontSize: 12, lineHeight: 19, color: colors.muted },
    card: { marginBottom: 8, padding: 14 },
    cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    cardTitle: { flex: 1, fontSize: 15, fontWeight: "800", color: colors.ink },
    meta: { marginTop: 3, fontSize: 10, color: colors.muted },
    badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 9 },
    actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
    modalBackdrop: { flex: 1, backgroundColor: "#00000099", justifyContent: "flex-end" },
    modalSheet: { backgroundColor: colors.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "92%" },
    modalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 18, borderBottomWidth: 1, borderBottomColor: colors.line },
    modalTitle: { fontSize: 18, fontWeight: "800", color: colors.ink },
    modalBody: { padding: 18 },
    label: { fontSize: 12, fontWeight: "800", color: colors.inkSoft, marginBottom: 8 },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 12 },
    chip: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 7 },
    chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
    chipText: { fontSize: 10, fontWeight: "800", color: colors.inkSoft },
    chipTextActive: { color: colors.onBrand },
    hint: { fontSize: 10, lineHeight: 16, color: colors.muted, marginTop: -4, marginBottom: 12 },
  });
}

function localDateTimeInput(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable onPress={onPress} style={[styles.chip, active ? styles.chipActive : null]} accessibilityRole="button" accessibilityState={{ selected: active }}>
      <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{label}</Text>
    </Pressable>
  );
}

export default function AdminAttendanceScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [data, setData] = useState<MobileAdminAttendanceResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [programId, setProgramId] = useState("");
  const [windowStart, setWindowStart] = useState("");
  const [windowEnd, setWindowEnd] = useState("");
  const [title, setTitle] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    const result = await apiFetch<MobileAdminAttendanceResponse>("/admin/attendance", { token });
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

  function startComposer() {
    const now = new Date();
    now.setMinutes(0, 0, 0);
    const end = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    setProgramId(data?.programs[0]?.id ?? "");
    setWindowStart(localDateTimeInput(now));
    setWindowEnd(localDateTimeInput(end));
    setTitle("");
    setError(null);
    setOpen(true);
  }

  async function submit() {
    if (!token) return;
    if (!programId) return setError("Choose a program.");
    const start = new Date(windowStart.trim().replace(" ", "T"));
    const end = new Date(windowEnd.trim().replace(" ", "T"));
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      return setError("Enter a valid check-in window. The end must be after the start.");
    }
    setSaving(true);
    setError(null);
    const result = await apiFetch<{ error?: string }>("/admin/attendance", {
      method: "POST",
      token,
      body: { programId, windowStart: start.toISOString(), windowEnd: end.toISOString(), title: title.trim() || undefined },
    });
    setSaving(false);
    if (!result.ok) return setError(errorMessage(result.data));
    setOpen(false);
    await load();
    Alert.alert("Check-in open", "The event QR link is now active. It stays the same for this session.");
  }

  async function changeStatus(sessionId: string, action: "close" | "reopen") {
    if (!token) return;
    const result = await apiFetch<{ error?: string }>(`/admin/attendance/${sessionId}`, { method: "PATCH", token, body: { action } });
    if (!result.ok) return setError(errorMessage(result.data));
    await load();
  }

  function confirmStatus(sessionId: string, action: "close" | "reopen") {
    Alert.alert(
      action === "close" ? "Close check-in" : "Reopen check-in",
      action === "close" ? "Members will no longer be able to check in. You can still mark attendance manually." : "Reopen this event check-in?",
      [{ text: "Cancel", style: "cancel" }, { text: action === "close" ? "Close" : "Reopen", onPress: () => void changeStatus(sessionId, action) }],
    );
  }

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.brand} />}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={20} color={colors.ink} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Operations</Text>
          <Text style={styles.title}>Attendance.</Text>
        </View>
        <Pressable onPress={startComposer} style={styles.back} accessibilityLabel="Open attendance session"><Ionicons name="add" size={24} color={colors.brand} /></Pressable>
      </View>
      <Text style={styles.intro}>Static event QR, manual marking and audited corrections. QR check-in reduces paperwork but does not prove physical presence by itself.</Text>
      <InlineError message={error} />

      {data?.sessions.length ? data.sessions.map((session) => (
        <Card key={session.id} style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.cardTitle}>{session.title}</Text>
            <Badge label={session.status} tone={session.status === "OPEN" ? "green" : "neutral"} />
          </View>
          <Text style={styles.meta}>{formatDate(session.windowStart)} → {formatDate(session.windowEnd)}</Text>
          <Text style={styles.meta}>{session.programTitle} · {session.campusKey ?? "Campus"}</Text>
          <View style={styles.badgeRow}>
            <Badge label={`${session.checkIns} check-ins`} tone="pink" />
            <Badge label={`${session.corrections} corrections`} tone="neutral" />
          </View>
          <View style={styles.actions}>
            <Button label="Open register" onPress={() => router.push({ pathname: "/admin/attendance/[sessionId]", params: { sessionId: session.id } })} />
            {session.checkInUrl ? <Button label="Share QR link" variant="secondary" onPress={() => void Share.share({ message: `NIFES attendance check-in: ${session.checkInUrl}` })} /> : null}
            {session.status === "OPEN" ? <Button label="Close" variant="secondary" onPress={() => confirmStatus(session.id, "close")} /> : <Button label="Reopen" variant="secondary" onPress={() => confirmStatus(session.id, "reopen")} />}
          </View>
        </Card>
      )) : <EmptyState title="No attendance sessions" body="Open a session for a program that has attendance enabled." action={<Button label="Open session" onPress={startComposer} />} />}

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Open attendance</Text>
              <Pressable onPress={() => setOpen(false)} accessibilityLabel="Close session form"><Ionicons name="close" size={22} color={colors.ink} /></Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Program</Text>
              <View style={styles.chipRow}>
                {(data?.programs ?? []).map((program) => <Chip key={program.id} label={`${program.title} · ${formatDate(program.startsAt)}`} active={programId === program.id} onPress={() => setProgramId(program.id)} />)}
              </View>
              <Field label="Session title (optional)" value={title} onChangeText={setTitle} placeholder="Defaults to the program title" />
              <Field label="Window starts" value={windowStart} onChangeText={setWindowStart} placeholder="2026-12-20 18:00" />
              <Field label="Window ends" value={windowEnd} onChangeText={setWindowEnd} placeholder="2026-12-20 20:00" />
              <Text style={styles.hint}>Use local date and time. The QR token is static for the whole session.</Text>
              <InlineError message={error} />
              <Button label="Open check-in" onPress={() => void submit()} loading={saving} />
              <Button label="Cancel" variant="ghost" onPress={() => setOpen(false)} style={{ marginTop: 6 }} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Page>
  );
}

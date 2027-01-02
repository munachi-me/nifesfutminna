import { useCallback, useState } from "react";
import { Alert, Pressable, RefreshControl, Share, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Avatar, Badge, Button, Card, EmptyState, InlineError, Page, SectionHeader } from "../../../src/components/ui";
import { useAuth } from "../../../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../../../src/api/client";
import type { MobileAdminSessionDetail } from "../../../src/types";
import { radius, type ThemeColors } from "../../../src/theme";
import { useTheme, useThemedStyles } from "../../../src/theme-context";

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 8, paddingBottom: 8 },
    back: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
    eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.6, textTransform: "uppercase", color: colors.pink },
    title: { marginTop: 2, fontSize: 27, fontWeight: "800", letterSpacing: -0.9, color: colors.ink },
    intro: { marginTop: 6, marginBottom: 12, fontSize: 12, lineHeight: 19, color: colors.muted },
    summary: { marginBottom: 10 },
    meta: { marginTop: 3, fontSize: 10, color: colors.muted },
    badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 9 },
    actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
    member: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 11, marginBottom: 6 },
    memberBody: { flex: 1 },
    name: { fontSize: 13, fontWeight: "800", color: colors.ink },
    memberMeta: { marginTop: 2, fontSize: 10, color: colors.muted },
  });
}

export default function AdminAttendanceSessionScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [data, setData] = useState<MobileAdminSessionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !sessionId) return;
    const result = await apiFetch<MobileAdminSessionDetail>(`/admin/attendance/${sessionId}`, { token });
    if (result.ok) {
      setData(result.data);
      setError(null);
    } else {
      setError(errorMessage(result.data));
    }
  }, [sessionId, token]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function mark(userId: string, name: string) {
    if (!token || !sessionId) return;
    setBusy(userId);
    const result = await apiFetch<MobileAdminSessionDetail>(`/admin/attendance/${sessionId}`, { method: "POST", token, body: { userId } });
    setBusy(null);
    if (!result.ok) return setError(errorMessage(result.data));
    setData(result.data);
    Alert.alert("Attendance recorded", `${name} has been marked present.`);
  }

  async function changeStatus(action: "close" | "reopen") {
    if (!token || !sessionId) return;
    const result = await apiFetch<MobileAdminSessionDetail>(`/admin/attendance/${sessionId}`, { method: "PATCH", token, body: { action } });
    if (!result.ok) return setError(errorMessage(result.data));
    setData(result.data);
  }

  function confirmStatus(action: "close" | "reopen") {
    Alert.alert(
      action === "close" ? "Close check-in" : "Reopen check-in",
      action === "close" ? "Members will no longer be able to check in. Manual marking remains available." : "Reopen this event check-in?",
      [{ text: "Cancel", style: "cancel" }, { text: action === "close" ? "Close" : "Reopen", onPress: () => void changeStatus(action) }],
    );
  }

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.brand} />}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={20} color={colors.ink} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Attendance register</Text>
          <Text style={styles.title}>{data?.session.title ?? "Session"}.</Text>
        </View>
      </View>
      <Text style={styles.intro}>Manual marks are audited. Duplicate check-ins are rejected by the server.</Text>
      <InlineError message={error} />
      {data ? (
        <>
          <Card style={styles.summary}>
            <View style={styles.badgeRow}>
              <Badge label={data.session.status} tone={data.session.status === "OPEN" ? "green" : "neutral"} />
              <Badge label={`${data.session.checkIns} checked in`} tone="pink" />
              <Badge label={data.session.programTitle} tone="neutral" />
            </View>
            <Text style={styles.meta}>{new Date(data.session.windowStart).toLocaleString()} → {new Date(data.session.windowEnd).toLocaleString()}</Text>
            <View style={styles.actions}>
              {data.session.checkInUrl ? <Button label="Share static QR link" variant="secondary" onPress={() => void Share.share({ message: `NIFES attendance check-in: ${data.session.checkInUrl}` })} /> : null}
              {data.session.status === "OPEN" ? <Button label="Close check-in" variant="secondary" onPress={() => confirmStatus("close")} /> : <Button label="Reopen check-in" variant="secondary" onPress={() => confirmStatus("reopen")} />}
            </View>
          </Card>
          <SectionHeader title={`Members (${data.members.length})`} />
          {data.members.length ? data.members.map((member) => (
            <View key={member.id} style={styles.member}>
              <Avatar uri={member.photoUrl} name={member.name} size={42} />
              <View style={styles.memberBody}>
                <Text style={styles.name}>{member.name}</Text>
                <Text style={styles.memberMeta}>{member.level ? `${member.level}L` : "Level not set"}{member.department ? ` · ${member.department}` : ""}</Text>
              </View>
              {member.checkedIn ? <Badge label={member.markedVia === "QR" ? "QR" : "Present"} tone="green" /> : <Button label="Mark" onPress={() => void mark(member.id, member.name)} loading={busy === member.id} style={{ minHeight: 38, paddingHorizontal: 14 }} />}
            </View>
          )) : <EmptyState title="No members in scope" body="Eligible members will appear here when the session scope is set." />}
        </>
      ) : <Text style={{ color: colors.muted, fontSize: 12 }}>Loading register…</Text>}
      <View style={{ height: 24 }} />
    </Page>
  );
}

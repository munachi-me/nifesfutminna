import { useCallback, useState } from "react";
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Badge, Button, Card, EmptyState, InlineError, Page, SectionHeader } from "../src/components/ui";
import { useAuth } from "../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../src/api/client";
import type { MobileAdminOverview } from "../src/types";
import { colors } from "../src/theme";

function shortDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export default function AdminScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<MobileAdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    const result = await apiFetch<MobileAdminOverview>("/admin", { token });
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

  async function decide(type: "UNIT" | "FAMILY", applicationId: string, decision: "APPROVED" | "REJECTED") {
    if (!token) return;
    setBusy(applicationId);
    const result = await apiFetch<{ error?: string }>("/admin/applications", { method: "POST", token, body: { type, applicationId, decision } });
    setBusy(null);
    if (!result.ok) {
      setError(errorMessage(result.data));
      return;
    }
    await load();
  }

  function confirmDecision(type: "UNIT" | "FAMILY", id: string, label: string, decision: "APPROVED" | "REJECTED") {
    Alert.alert(`${decision === "APPROVED" ? "Approve" : "Reject"} application`, `${decision === "APPROVED" ? "Approve" : "Reject"} ${label}?`, [
      { text: "Cancel", style: "cancel" },
      { text: decision === "APPROVED" ? "Approve" : "Reject", style: decision === "REJECTED" ? "destructive" : "default", onPress: () => void decide(type, id, decision) },
    ]);
  }

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.pink} />}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={20} color={colors.ink} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Scoped leadership</Text>
          <Text style={styles.title}>Admin.</Text>
        </View>
      </View>
      <Text style={styles.intro}>Only the roles assigned to you are shown. Every decision is checked again on the server for campus, unit, family and gender scope.</Text>
      <InlineError message={error} />

      {data?.positions.length ? (
        <View style={styles.positionRow}>
          {data.positions.map((position) => <Badge key={position.assignmentId} label={`${position.label}${position.campusKey ? ` · ${position.campusKey}` : ""}`} tone="dark" />)}
        </View>
      ) : null}

      <SectionHeader title="Unit applications" />
      {data?.pendingUnitApplications.length ? data.pendingUnitApplications.map((application) => (
        <Card key={application.id} style={styles.card}>
          <Text style={styles.cardTitle}>{application.memberName}</Text>
          <Text style={styles.cardMeta}>{application.unitName} · {shortDate(application.createdAt)}</Text>
          <View style={styles.actions}>
            <Button label="Approve" onPress={() => confirmDecision("UNIT", application.id, `${application.memberName} to ${application.unitName}`, "APPROVED")} loading={busy === application.id} />
            <Button label="Reject" variant="secondary" onPress={() => confirmDecision("UNIT", application.id, `${application.memberName} from ${application.unitName}`, "REJECTED")} />
          </View>
        </Card>
      )) : <EmptyState title="No pending unit applications" body="Applications for units you administer will appear here." />}

      <SectionHeader title="Family applications" />
      {data?.pendingFamilyApplications.length ? data.pendingFamilyApplications.map((application) => (
        <Card key={application.id} style={styles.card}>
          <Text style={styles.cardTitle}>{application.memberName}</Text>
          <Text style={styles.cardMeta}>{application.familyName} family · {shortDate(application.createdAt)}</Text>
          <View style={styles.actions}>
            <Button label="Approve" onPress={() => confirmDecision("FAMILY", application.id, `${application.memberName} to ${application.familyName}`, "APPROVED")} loading={busy === application.id} />
            <Button label="Reject" variant="secondary" onPress={() => confirmDecision("FAMILY", application.id, `${application.memberName} from ${application.familyName}`, "REJECTED")} />
          </View>
        </Card>
      )) : <EmptyState title="No pending family applications" body="Applications for families you administer will appear here." />}

      <SectionHeader title="Open attendance sessions" />
      {data?.upcomingAttendanceSessions.length ? data.upcomingAttendanceSessions.map((session) => (
        <View key={session.id} style={styles.sessionRow}>
          <View style={styles.sessionIcon}><Ionicons name="qr-code-outline" size={18} color={colors.pink} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{session.title}</Text>
            <Text style={styles.cardMeta}>{shortDate(session.windowStart)} · closes {new Date(session.windowEnd).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</Text>
          </View>
          <Badge label={session.status} tone="green" />
        </View>
      )) : <EmptyState title="No open sessions" body="Start an attendance session from the web admin dashboard, then members can check in by QR." />}

      <Text style={styles.note}>Need to publish programs, announcements or manage members? Use the full web dashboard at nifesfutminna.com.ng/admin.</Text>
      <View style={{ height: 24 }} />
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 8, paddingBottom: 8 },
  back: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.pink },
  title: { marginTop: 2, fontSize: 32, fontWeight: "800", letterSpacing: -1.2, color: colors.ink },
  intro: { marginTop: 6, marginBottom: 12, fontSize: 12, lineHeight: 19, color: colors.muted },
  positionRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 4 },
  card: { marginBottom: 8, padding: 14 },
  cardTitle: { fontSize: 14, fontWeight: "800", color: colors.ink },
  cardMeta: { marginTop: 3, fontSize: 10, color: colors.muted },
  actions: { flexDirection: "row", gap: 8, marginTop: 12 },
  sessionRow: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.white, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 12, marginBottom: 6 },
  sessionIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.pinkWash, alignItems: "center", justifyContent: "center" },
  note: { marginTop: 20, fontSize: 11, lineHeight: 17, color: colors.muted, textAlign: "center" },
});

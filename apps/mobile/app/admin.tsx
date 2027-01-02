import { useCallback, useState } from "react";
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { useFocusEffect, useRouter } from "expo-router";
import { Badge, Button, Card, EmptyState, InlineError, Page, SectionHeader } from "../src/components/ui";
import { PortalSwitcher } from "../src/components/PortalSwitcher";
import { useAuth } from "../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../src/api/client";
import type { MobileAdminOverview } from "../src/types";
import { radius, type ThemeColors } from "../src/theme";
import { useTheme, useThemedStyles } from "../src/theme-context";

function shortDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 8, paddingBottom: 8 },
    back: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
    eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.6, textTransform: "uppercase", color: colors.pink },
    title: { marginTop: 2, fontSize: 32, fontWeight: "800", letterSpacing: -1.1, color: colors.ink },
    intro: { marginTop: 6, marginBottom: 14, fontSize: 12, lineHeight: 19, color: colors.muted },
    positionRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 8 },
    toolGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    tool: { width: "48.5%", backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 13, gap: 9 },
    toolIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: colors.brandSoft, alignItems: "center", justifyContent: "center" },
    toolLabel: { fontSize: 12, fontWeight: "800", color: colors.ink },
    toolHint: { fontSize: 9, lineHeight: 14, color: colors.muted },
    card: { marginBottom: 8, padding: 14 },
    cardTitle: { fontSize: 14, fontWeight: "800", color: colors.ink },
    cardMeta: { marginTop: 3, fontSize: 10, color: colors.muted },
    actions: { flexDirection: "row", gap: 8, marginTop: 12 },
    sessionRow: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12, marginBottom: 6 },
    sessionIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.pinkWash, alignItems: "center", justifyContent: "center" },
    note: { marginTop: 18, fontSize: 11, lineHeight: 17, color: colors.muted, textAlign: "center" },
  });
}

function ToolCard({ icon, label, hint, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; hint: string; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable onPress={onPress} style={styles.tool} accessibilityRole="button">
      <View style={styles.toolIcon}><Ionicons name={icon} size={19} color={colors.brand} /></View>
      <Text style={styles.toolLabel}>{label}</Text>
      <Text style={styles.toolHint}>{hint}</Text>
    </Pressable>
  );
}

export default function AdminScreen() {
  const { token, user } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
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

  const permissions = user?.permissions ?? [];
  const can = (permission: string) => permissions.includes(permission);
  const web = "https://nifesfutminna.com.ng/admin";

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.brand} />}>
      <View style={styles.header}>
        <Pressable onPress={() => router.replace("/(tabs)/more")} style={styles.back}><Ionicons name="arrow-back" size={20} color={colors.ink} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Scoped leadership</Text>
          <Text style={styles.title}>Admin portal.</Text>
        </View>
      </View>
      <Text style={styles.intro}>Only the tools assigned to you are shown. Every action is checked again on the server for campus, unit, family and gender scope.</Text>
      <InlineError message={error} />

      <PortalSwitcher current="admin" />

      {data?.positions.length ? (
        <View style={styles.positionRow}>
          {data.positions.map((position) => <Badge key={position.assignmentId} label={`${position.label}${position.campusKey ? ` · ${position.campusKey}` : ""}`} tone="dark" />)}
        </View>
      ) : null}

      <SectionHeader title="Leadership tools" />
      <View style={styles.toolGrid}>
        {can("announcements:manage") ? <ToolCard icon="megaphone-outline" label="Announcements" hint="Publish and archive scoped notices" onPress={() => router.push("/admin/announcements")} /> : null}
        {can("programs:manage") ? <ToolCard icon="calendar-outline" label="Programs" hint="Create campus, unit and family programs" onPress={() => router.push("/admin/programs")} /> : null}
        {can("attendance:manage") || can("attendance:mark") ? <ToolCard icon="qr-code-outline" label="Attendance" hint="Open sessions, share QR and mark members" onPress={() => router.push("/admin/attendance")} /> : null}
        {can("members:read") || can("members:manage") ? <ToolCard icon="people-outline" label="Members" hint="Search scoped member records" onPress={() => router.push("/admin/members")} /> : null}
        <ToolCard icon="checkmark-done-outline" label="Applications" hint="Decide unit and family membership requests" onPress={() => void WebBrowser.openBrowserAsync(`${web}/applications`)} />
        <ToolCard icon="briefcase-outline" label="Service requests" hint="Review external support requests on the web" onPress={() => void WebBrowser.openBrowserAsync(`${web}/services`)} />
        <ToolCard icon="hand-left-outline" label="Prayer requests" hint="Open the authorised prayer inbox on the web" onPress={() => void WebBrowser.openBrowserAsync(`${web}/prayer-requests`)} />
        <ToolCard icon="bar-chart-outline" label="Reports" hint="Exports and attendance follow-up on the web" onPress={() => void WebBrowser.openBrowserAsync(`${web}/reports`)} />
      </View>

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

      <SectionHeader title="Open attendance" />
      {data?.upcomingAttendanceSessions.length ? data.upcomingAttendanceSessions.map((session) => (
        <Pressable key={session.id} onPress={() => router.push({ pathname: "/admin/attendance/[sessionId]", params: { sessionId: session.id } })} style={styles.sessionRow}>
          <View style={styles.sessionIcon}><Ionicons name="qr-code-outline" size={18} color={colors.pink} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{session.title}</Text>
            <Text style={styles.cardMeta}>{shortDate(session.windowStart)} · closes {new Date(session.windowEnd).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</Text>
          </View>
          <Badge label={session.status} tone="green" />
        </Pressable>
      )) : <EmptyState title="No open sessions" body="Open a check-in session from the Attendance tool." />}

      <Text style={styles.note}>Need exports, service-request review or full reporting? Open the web admin workspace at nifesfutminna.com.ng/admin.</Text>
      <View style={{ height: 24 }} />
    </Page>
  );
}

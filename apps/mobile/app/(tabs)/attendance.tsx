import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Badge, Button, Card, EmptyState, Field, InlineError, Page, Stat } from "../../src/components/ui";
import { useAuth } from "../../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../../src/api/client";
import type { AttendanceResponse } from "../../src/types";
import { type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

function tokenFromScan(value: string): string | null {
  try {
    const url = new URL(value);
    return url.searchParams.get("token");
  } catch {
    const match = value.match(/[?&]token=([^&]+)/);
    return match?.[1] ? decodeURIComponent(match[1]) : value.trim() || null;
  }
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

export default function AttendanceScreen() {
  const { token: authToken, user } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{ token?: string }>();
  const [data, setData] = useState<AttendanceResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [manualToken, setManualToken] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const handled = useRef(false);

  const load = useCallback(async () => {
    if (!authToken) return;
    const result = await apiFetch<AttendanceResponse>("/attendance", { token: authToken });
    if (result.ok) {
      setData(result.data);
      setError(null);
    } else {
      setError(errorMessage(result.data));
    }
  }, [authToken]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const checkIn = useCallback(async (value: string) => {
    if (!authToken || !value.trim()) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    const result = await apiFetch<{ error?: string }>("/attendance", { method: "POST", token: authToken, body: { token: value.trim() } });
    setBusy(false);
    if (!result.ok) {
      setError(errorMessage(result.data));
      return;
    }
    setMessage("Attendance recorded. You are checked in for this event.");
    setManualToken("");
    setScanning(false);
    await load();
  }, [authToken, load]);

  useEffect(() => {
    if (params.token && !handled.current) {
      handled.current = true;
      void checkIn(params.token);
    }
  }, [checkIn, params.token]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function openScanner() {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        setError("Allow camera access to scan the event QR code. You can still paste the check-in link below.");
        return;
      }
    }
    setError(null);
    setScanning(true);
  }

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.brand} />}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Presence</Text>
          <Text style={styles.title}>Attendance.</Text>
        </View>
        {user?.adminPositions.length ? (
          <Pressable onPress={() => router.push("/admin/attendance")} style={styles.adminButton}>
            <Ionicons name="shield-checkmark-outline" size={17} color={colors.brand} />
          </Pressable>
        ) : null}
      </View>
      <Text style={styles.intro}>Your own attendance is private. Check in with the event QR code or paste the check-in link.</Text>
      <InlineError message={error} />
      {message ? <View style={styles.success}><Text style={styles.successText}>{message}</Text></View> : null}

      <View style={styles.stats}>
        <Stat label="Present" value={data?.kpi.present ?? 0} tone="green" />
        <Stat label="Absent" value={data?.kpi.absent ?? 0} tone="amber" />
        <Stat label="Rate" value={data?.kpi.rate == null ? "—" : `${Math.round(data.kpi.rate)}%`} tone="pink" />
      </View>

      <Card style={styles.checkCard}>
        <Text style={styles.cardTitle}>Check in to an event</Text>
        <Text style={styles.cardBody}>The QR code stays the same for the whole event. Only active check-in windows are accepted, and duplicate check-ins are blocked.</Text>
        {scanning ? (
          <View style={styles.cameraWrap}>
            <CameraView
              style={styles.camera}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={({ data: scanned }) => {
                const token = tokenFromScan(scanned);
                if (token) void checkIn(token);
              }}
            />
            <Button label="Cancel scan" variant="secondary" onPress={() => setScanning(false)} style={{ marginTop: 10 }} />
          </View>
        ) : (
          <Button label="Scan event QR code" onPress={() => void openScanner()} style={{ marginTop: 12 }} />
        )}
        <View style={styles.divider} />
        <Field label="Or paste the check-in link/token" value={manualToken} onChangeText={setManualToken} autoCapitalize="none" autoCorrect={false} placeholder="https://…/attendance/check-in?token=…" />
        <Button label="Check in" onPress={() => void checkIn(manualToken)} loading={busy} disabled={!manualToken.trim()} />
      </Card>

      <Text style={styles.sectionTitle}>Your history</Text>
      {data?.history.length ? data.history.map((item) => (
        <View key={item.id} style={styles.historyRow}>
          <View style={[styles.statusDot, item.status === "PRESENT" ? styles.present : item.status === "EXCUSED" ? styles.excused : styles.absent]} />
          <View style={{ flex: 1 }}>
            <Text style={styles.historyTitle}>{item.title}</Text>
            <Text style={styles.historyMeta}>{formatDate(item.date)} · {item.markedVia === "QR" ? "QR check-in" : "Manual"}</Text>
          </View>
          <Badge label={item.status} tone={item.status === "PRESENT" ? "green" : item.status === "EXCUSED" ? "amber" : "red"} />
        </View>
      )) : <EmptyState title="No attendance history yet" body="Your finalized event attendance will appear here." />}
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
  intro: { marginTop: 6, marginBottom: 12, fontSize: 12, lineHeight: 19, color: colors.muted },
  success: { backgroundColor: colors.greenWash, borderRadius: 12, padding: 12, marginBottom: 12 },
  successText: { color: colors.green, fontSize: 12, fontWeight: "700", lineHeight: 18 },
  stats: { flexDirection: "row", gap: 8, marginBottom: 12 },
  checkCard: { padding: 15 },
  cardTitle: { fontSize: 17, fontWeight: "800", color: colors.ink },
  cardBody: { marginTop: 5, fontSize: 12, lineHeight: 18, color: colors.muted },
  cameraWrap: { marginTop: 12 },
  camera: { height: 260, borderRadius: 16, overflow: "hidden" },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 16 },
  sectionTitle: { marginTop: 22, marginBottom: 10, fontSize: 18, fontWeight: "800", color: colors.ink },
  historyRow: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.white, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 12, marginBottom: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  present: { backgroundColor: colors.green },
  absent: { backgroundColor: colors.red },
  excused: { backgroundColor: colors.amber },
  historyTitle: { fontSize: 13, fontWeight: "700", color: colors.ink },
  historyMeta: { marginTop: 2, fontSize: 10, color: colors.muted },
  });
}

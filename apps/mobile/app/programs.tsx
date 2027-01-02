import { useCallback, useState } from "react";
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Badge, Button, Card, EmptyState, InlineError, Page } from "../src/components/ui";
import { useAuth } from "../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../src/api/client";
import type { MobileProgram } from "../src/types";
import { type ThemeColors } from "../src/theme";
import { useTheme, useThemedStyles } from "../src/theme-context";

function formatRange(program: MobileProgram) {
  const start = new Date(program.startsAt);
  const date = start.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  const startTime = start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (!program.endsAt) return `${date} · ${startTime}`;
  const end = new Date(program.endsAt);
  const sameDay = end.toDateString() === start.toDateString();
  const endTime = end.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return `${date} · ${startTime} – ${endTime}${sameDay ? "" : ` (${end.toLocaleDateString(undefined, { day: "numeric", month: "short" })})`}`;
}

export default function ProgramsScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const [programs, setPrograms] = useState<MobileProgram[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    const result = await apiFetch<{ programs: MobileProgram[] }>("/programs", { token });
    if (result.ok) {
      setPrograms(result.data.programs);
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

  async function register(program: MobileProgram) {
    if (!token) return;
    setBusy(program.id);
    const result = await apiFetch<{ error?: string }>(`/programs/${program.id}/register`, { method: "POST", token });
    setBusy(null);
    if (!result.ok) {
      setError(errorMessage(result.data));
      return;
    }
    setPrograms((current) => current.map((item) => item.id === program.id ? { ...item, registered: true } : item));
    Alert.alert("Registered", `You are registered for ${program.title}.`);
  }

  const ordered = [...programs].sort((a, b) => (a.id === focus ? -1 : b.id === focus ? 1 : 0));

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.brand} />}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={20} color={colors.ink} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Gather</Text>
          <Text style={styles.title}>Programs.</Text>
        </View>
      </View>
      <Text style={styles.intro}>Campus, unit, family and DCG programs you can see. Registration is only required where the organiser opened it.</Text>
      <InlineError message={error} />
      <View style={styles.list}>
        {ordered.length ? ordered.map((program) => (
          <Card key={program.id} style={[styles.card, focus === program.id ? styles.focused : null]}>
            <View style={styles.cardTop}>
              <View style={styles.dateBadge}>
                <Text style={styles.dateDay}>{new Date(program.startsAt).getDate()}</Text>
                <Text style={styles.dateMonth}>{new Date(program.startsAt).toLocaleDateString(undefined, { month: "short" }).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{program.title}</Text>
                <Text style={styles.cardMeta}>{formatRange(program)}</Text>
                <View style={styles.badgeRow}>
                  <Badge label={program.scope.replaceAll("_", " ")} tone="neutral" />
                  {program.campusName ? <Badge label={program.campusName} tone="pink" /> : null}
                  {program.registered ? <Badge label="Registered" tone="green" /> : null}
                </View>
              </View>
            </View>
            {program.description ? <Text style={styles.body}>{program.description}</Text> : null}
            {program.location ? <Text style={styles.location}><Ionicons name="location-outline" size={12} color={colors.muted} /> {program.location}</Text> : null}
            {!program.registered ? (
              <Button label="Register" onPress={() => void register(program)} loading={busy === program.id} style={{ marginTop: 12 }} />
            ) : null}
          </Card>
        )) : <EmptyState title="No upcoming programs" body="Campus, unit and family leaders will publish programs here." />}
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
  list: { gap: 8 },
  card: { padding: 14 },
  focused: { borderColor: colors.pink, borderWidth: 1.5 },
  cardTop: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  dateBadge: { width: 52, height: 56, borderRadius: 14, backgroundColor: colors.sand, alignItems: "center", justifyContent: "center" },
  dateDay: { fontSize: 21, fontWeight: "900", color: colors.ink },
  dateMonth: { fontSize: 8, fontWeight: "900", color: colors.pink, letterSpacing: 1 },
  cardTitle: { fontSize: 16, fontWeight: "800", letterSpacing: -0.3, color: colors.ink },
  cardMeta: { marginTop: 3, fontSize: 10, lineHeight: 15, color: colors.muted },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 7 },
  body: { marginTop: 10, fontSize: 12, lineHeight: 18, color: colors.muted },
  location: { marginTop: 8, fontSize: 11, color: colors.muted },
  });
}

import { useCallback, useState } from "react";
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Badge, Button, Card, EmptyState, Field, InlineError, Page } from "../../src/components/ui";
import { useAuth } from "../../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../../src/api/client";
import type { MobileAdminProgramsResponse } from "../../src/types";
import { radius, type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

const SCOPE_LABELS: Record<string, string> = {
  BOTH_CAMPUSES: "Both campuses",
  CAMPUS: "Campus",
  UNIT: "Unit",
  FAMILY: "Family",
  DCG: "DCG",
};

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 8, paddingBottom: 8 },
    back: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
    eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.6, textTransform: "uppercase", color: colors.pink },
    title: { marginTop: 2, fontSize: 30, fontWeight: "800", letterSpacing: -1, color: colors.ink },
    intro: { marginTop: 6, marginBottom: 14, fontSize: 12, lineHeight: 19, color: colors.muted },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 12 },
    chip: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 7 },
    chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
    chipText: { fontSize: 10, fontWeight: "800", color: colors.inkSoft },
    chipTextActive: { color: colors.onBrand },
    card: { marginBottom: 8, padding: 14 },
    cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    cardTitle: { flex: 1, fontSize: 15, fontWeight: "800", color: colors.ink },
    meta: { marginTop: 3, fontSize: 10, color: colors.muted },
    body: { marginTop: 8, fontSize: 12, lineHeight: 18, color: colors.inkSoft },
    badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 9 },
    modalBackdrop: { flex: 1, backgroundColor: "#00000099", justifyContent: "flex-end" },
    modalSheet: { backgroundColor: colors.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "92%" },
    modalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 18, borderBottomWidth: 1, borderBottomColor: colors.line },
    modalTitle: { fontSize: 18, fontWeight: "800", color: colors.ink },
    modalBody: { padding: 18 },
    label: { fontSize: 12, fontWeight: "800", color: colors.inkSoft, marginBottom: 8 },
    switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8, marginBottom: 8 },
    switchLabel: { fontSize: 12, fontWeight: "800", color: colors.ink },
    switchHint: { marginTop: 2, fontSize: 10, color: colors.muted, maxWidth: 250 },
    hint: { fontSize: 10, lineHeight: 16, color: colors.muted, marginTop: -4, marginBottom: 12 },
  });
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable onPress={onPress} style={[styles.chip, active ? styles.chipActive : null]} accessibilityRole="button" accessibilityState={{ selected: active }}>
      <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{label}</Text>
    </Pressable>
  );
}

function localDateTimeInput(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export default function AdminProgramsScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [data, setData] = useState<MobileAdminProgramsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [scope, setScope] = useState("CAMPUS");
  const [campusId, setCampusId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [familyId, setFamilyId] = useState("");
  const [dcgGroupId, setDcgGroupId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [venue, setVenue] = useState("");
  const [attendanceEnabled, setAttendanceEnabled] = useState(true);
  const [createLinkedAnnouncement, setCreateLinkedAnnouncement] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    const result = await apiFetch<MobileAdminProgramsResponse>("/admin/programs", { token });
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
    const options = data?.options;
    setTitle("");
    setDescription("");
    setScope(options?.scopes[0] ?? "CAMPUS");
    setCampusId(options?.campuses[0]?.id ?? "");
    setUnitId(options?.units[0]?.id ?? "");
    setFamilyId(options?.families[0]?.id ?? "");
    setDcgGroupId(options?.dcgGroups[0]?.id ?? "");
    const next = new Date(Date.now() + 24 * 60 * 60 * 1000);
    next.setMinutes(0, 0, 0);
    setStartsAt(localDateTimeInput(next));
    setEndsAt("");
    setVenue("");
    setAttendanceEnabled(true);
    setCreateLinkedAnnouncement(true);
    setError(null);
    setOpen(true);
  }

  async function submit() {
    if (!token) return;
    if (!title.trim()) return setError("Enter a program title.");
    const start = new Date(startsAt.trim().replace(" ", "T"));
    if (Number.isNaN(start.getTime())) return setError("Enter a valid start date and time, for example 2026-12-20 18:00.");
    const end = endsAt.trim() ? new Date(endsAt.trim().replace(" ", "T")) : null;
    if (end && Number.isNaN(end.getTime())) return setError("Enter a valid end date and time.");
    if (end && end <= start) return setError("The end time must be after the start time.");
    setSaving(true);
    setError(null);
    const result = await apiFetch<{ error?: string }>("/admin/programs", {
      method: "POST",
      token,
      body: {
        title: title.trim(),
        description: description.trim() || undefined,
        scope,
        campusId: scope === "CAMPUS" ? campusId || undefined : undefined,
        unitId: scope === "UNIT" ? unitId || undefined : undefined,
        familyId: scope === "FAMILY" ? familyId || undefined : undefined,
        dcgGroupId: scope === "DCG" ? dcgGroupId || undefined : undefined,
        startsAt: start.toISOString(),
        endsAt: end?.toISOString(),
        venue: venue.trim() || undefined,
        attendanceEnabled,
        createLinkedAnnouncement,
      },
    });
    setSaving(false);
    if (!result.ok) return setError(errorMessage(result.data));
    setOpen(false);
    await load();
    Alert.alert("Program created", createLinkedAnnouncement ? "The program and its linked announcement were saved." : "The program was saved.");
  }

  const options = data?.options;
  const scopeOptions = scope === "CAMPUS" ? options?.campuses ?? [] : scope === "UNIT" ? options?.units ?? [] : scope === "FAMILY" ? options?.families ?? [] : scope === "DCG" ? options?.dcgGroups ?? [] : [];
  const selectedScope = scope === "CAMPUS" ? campusId : scope === "UNIT" ? unitId : scope === "FAMILY" ? familyId : dcgGroupId;
  const setSelectedScope = scope === "CAMPUS" ? setCampusId : scope === "UNIT" ? setUnitId : scope === "FAMILY" ? setFamilyId : setDcgGroupId;

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.brand} />}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={20} color={colors.ink} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Operations</Text>
          <Text style={styles.title}>Programs.</Text>
        </View>
        <Pressable onPress={startComposer} style={styles.back} accessibilityLabel="Create program"><Ionicons name="add" size={24} color={colors.brand} /></Pressable>
      </View>
      <Text style={styles.intro}>Create campus, unit, family and DCG programs. Titles are free-form; the Cardinal Programs are reference names, not a fixed list.</Text>
      <InlineError message={error} />

      {data?.programs.length ? data.programs.map((program) => (
        <Card key={program.id} style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.cardTitle}>{program.title}</Text>
            <Badge label={program.status} tone={program.status === "SCHEDULED" ? "green" : "neutral"} />
          </View>
          <Text style={styles.meta}>{formatDate(program.startsAt)} · {program.scopeLabel}</Text>
          {program.venue ? <Text style={styles.meta}>{program.venue}</Text> : null}
          {program.description ? <Text style={styles.body} numberOfLines={3}>{program.description}</Text> : null}
          <View style={styles.badgeRow}>
            <Badge label={SCOPE_LABELS[program.scope] ?? program.scope} tone="neutral" />
            {program.attendanceEnabled ? <Badge label="Attendance" tone="pink" /> : null}
          </View>
        </Card>
      )) : <EmptyState title="No programs in your scope" body="Create a program for your campus, unit or family." action={<Button label="New program" onPress={startComposer} />} />}

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>New program</Text>
              <Pressable onPress={() => setOpen(false)} accessibilityLabel="Close composer"><Ionicons name="close" size={22} color={colors.ink} /></Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Field label="Program title" value={title} onChangeText={setTitle} placeholder="Enter your own program title" />
              <Field label="Description" value={description} onChangeText={setDescription} multiline placeholder="What should members know?" />
              <Text style={styles.label}>Scope</Text>
              <View style={styles.chipRow}>
                {(options?.scopes ?? []).map((value) => (
                  <Chip key={value} label={SCOPE_LABELS[value] ?? value} active={scope === value} onPress={() => { setScope(value); setCampusId(options?.campuses[0]?.id ?? ""); setUnitId(options?.units[0]?.id ?? ""); setFamilyId(options?.families[0]?.id ?? ""); setDcgGroupId(options?.dcgGroups[0]?.id ?? ""); }} />
                ))}
              </View>
              {scopeOptions.length ? (
                <>
                  <Text style={styles.label}>{scope === "UNIT" ? "Unit" : scope === "FAMILY" ? "Family" : scope === "DCG" ? "DCG cell" : "Campus"}</Text>
                  <View style={styles.chipRow}>
                    {scopeOptions.map((option) => <Chip key={option.id} label={option.name} active={selectedScope === option.id} onPress={() => setSelectedScope(option.id)} />)}
                  </View>
                </>
              ) : null}
              <Field label="Starts" value={startsAt} onChangeText={setStartsAt} placeholder="2026-12-20 18:00" />
              <Field label="Ends (optional)" value={endsAt} onChangeText={setEndsAt} placeholder="2026-12-20 20:00" />
              <Text style={styles.hint}>Use your local date and time. Example: 2026-12-20 18:00.</Text>
              <Field label="Venue" value={venue} onChangeText={setVenue} placeholder="Chapel, lecture theatre or online" />
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}><Text style={styles.switchLabel}>Attendance enabled</Text><Text style={styles.switchHint}>Allow check-in sessions for this program.</Text></View>
                <Switch value={attendanceEnabled} onValueChange={setAttendanceEnabled} trackColor={{ false: colors.sand, true: `${colors.brand}66` }} thumbColor={attendanceEnabled ? colors.brand : colors.white} />
              </View>
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}><Text style={styles.switchLabel}>Create linked announcement</Text><Text style={styles.switchHint}>Publish a matching notice to the same audience.</Text></View>
                <Switch value={createLinkedAnnouncement} onValueChange={setCreateLinkedAnnouncement} trackColor={{ false: colors.sand, true: `${colors.brand}66` }} thumbColor={createLinkedAnnouncement ? colors.brand : colors.white} />
              </View>
              <InlineError message={error} />
              <Button label="Create program" onPress={() => void submit()} loading={saving} />
              <Button label="Cancel" variant="ghost" onPress={() => setOpen(false)} style={{ marginTop: 6 }} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Page>
  );
}

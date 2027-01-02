import { useCallback, useState } from "react";
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Badge, Button, Card, EmptyState, Field, InlineError, Page } from "../../src/components/ui";
import { useAuth } from "../../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../../src/api/client";
import type { MobileAdminAnnouncement, MobileAdminAnnouncementsResponse } from "../../src/types";
import { radius, type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

const AUDIENCE_LABELS: Record<string, string> = {
  CAMPUS: "Campus",
  PUBLIC: "Public",
  UNIT: "Unit",
  FAMILY: "Family",
  DCG: "DCG cell",
  DCG_ALL: "All DCG",
  ALL_MEMBERS: "All members",
  BOTH_CAMPUSES: "Both campuses",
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
    actions: { flexDirection: "row", gap: 8, marginTop: 12 },
    modalBackdrop: { flex: 1, backgroundColor: "#00000099", justifyContent: "flex-end" },
    modalSheet: { backgroundColor: colors.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "92%" },
    modalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 18, borderBottomWidth: 1, borderBottomColor: colors.line },
    modalTitle: { fontSize: 18, fontWeight: "800", color: colors.ink },
    modalBody: { padding: 18 },
    label: { fontSize: 12, fontWeight: "800", color: colors.inkSoft, marginBottom: 8 },
    switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8, marginBottom: 8 },
    switchLabel: { fontSize: 12, fontWeight: "800", color: colors.ink },
    switchHint: { marginTop: 2, fontSize: 10, color: colors.muted, maxWidth: 240 },
    empty: { marginTop: 8 },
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

export default function AdminAnnouncementsScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [data, setData] = useState<MobileAdminAnnouncementsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("CAMPUS");
  const [campusId, setCampusId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [familyId, setFamilyId] = useState("");
  const [dcgGroupId, setDcgGroupId] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [publish, setPublish] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    const result = await apiFetch<MobileAdminAnnouncementsResponse>("/admin/announcements", { token });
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
    setBody("");
    setAudience(options?.audiences[0] ?? "CAMPUS");
    setCampusId(options?.campuses[0]?.id ?? "");
    setUnitId(options?.units[0]?.id ?? "");
    setFamilyId(options?.families[0]?.id ?? "");
    setDcgGroupId(options?.dcgGroups[0]?.id ?? "");
    setIsPinned(false);
    setPublish(true);
    setError(null);
    setOpen(true);
  }

  async function submit() {
    if (!token) return;
    if (!title.trim()) return setError("Enter an announcement title.");
    if (!body.trim()) return setError("Enter the announcement message.");
    setSaving(true);
    setError(null);
    const result = await apiFetch<{ error?: string }>("/admin/announcements", {
      method: "POST",
      token,
      body: {
        title: title.trim(),
        body: body.trim(),
        audience,
        campusId: ["CAMPUS", "PUBLIC", "DCG_ALL"].includes(audience) ? campusId || null : null,
        unitId: audience === "UNIT" ? unitId || null : null,
        familyId: audience === "FAMILY" ? familyId || null : null,
        dcgGroupId: audience === "DCG" ? dcgGroupId || null : null,
        isPinned,
        publish,
      },
    });
    setSaving(false);
    if (!result.ok) return setError(errorMessage(result.data));
    setOpen(false);
    await load();
    Alert.alert(publish ? "Announcement published" : "Draft saved", "The audience restrictions were checked on the server.");
  }

  async function changeStatus(item: MobileAdminAnnouncement, action: "publish" | "archive") {
    if (!token) return;
    setBusy(item.id);
    const result = await apiFetch<{ error?: string }>(`/admin/announcements/${item.id}`, { method: "PATCH", token, body: { action } });
    setBusy(null);
    if (!result.ok) return setError(errorMessage(result.data));
    await load();
  }

  function confirmStatus(item: MobileAdminAnnouncement, action: "publish" | "archive") {
    Alert.alert(
      action === "publish" ? "Publish announcement" : "Archive announcement",
      action === "publish" ? "Publish this announcement to its selected audience?" : "Archive this announcement? Members will no longer see it.",
      [
        { text: "Cancel", style: "cancel" },
        { text: action === "publish" ? "Publish" : "Archive", style: action === "archive" ? "destructive" : "default", onPress: () => void changeStatus(item, action) },
      ],
    );
  }

  const options = data?.options;
  const scopeOptions = audience === "CAMPUS" || audience === "PUBLIC" || audience === "DCG_ALL"
    ? options?.campuses ?? []
    : audience === "UNIT"
      ? options?.units ?? []
      : audience === "FAMILY"
        ? options?.families ?? []
        : audience === "DCG"
          ? options?.dcgGroups ?? []
          : [];
  const selectedScope = audience === "CAMPUS" || audience === "PUBLIC" || audience === "DCG_ALL"
    ? campusId
    : audience === "UNIT"
      ? unitId
      : audience === "FAMILY"
        ? familyId
        : dcgGroupId;
  const setSelectedScope = audience === "CAMPUS" || audience === "PUBLIC" || audience === "DCG_ALL"
    ? setCampusId
    : audience === "UNIT"
      ? setUnitId
      : audience === "FAMILY"
        ? setFamilyId
        : setDcgGroupId;

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.brand} />}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={20} color={colors.ink} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Operations</Text>
          <Text style={styles.title}>Announcements.</Text>
        </View>
        <Pressable onPress={startComposer} style={styles.back} accessibilityLabel="Create announcement"><Ionicons name="add" size={24} color={colors.brand} /></Pressable>
      </View>
      <Text style={styles.intro}>Publish campus, unit, family or DCG notices. The server checks your role, scope and audience before saving.</Text>
      <InlineError message={error} />

      {data?.announcements.length ? data.announcements.map((announcement) => (
        <Card key={announcement.id} style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.cardTitle}>{announcement.title}</Text>
            {announcement.isPinned ? <Badge label="Pinned" tone="pink" /> : null}
          </View>
          <Text style={styles.meta}>{announcement.scopeLabel} · {new Date(announcement.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</Text>
          <Text style={styles.body} numberOfLines={3}>{announcement.body}</Text>
          <View style={styles.badgeRow}>
            <Badge label={announcement.status} tone={announcement.status === "PUBLISHED" ? "green" : announcement.status === "DRAFT" ? "amber" : "neutral"} />
            <Badge label={AUDIENCE_LABELS[announcement.audience] ?? announcement.audience} tone="neutral" />
          </View>
          <View style={styles.actions}>
            {announcement.status === "DRAFT" ? <Button label="Publish" onPress={() => confirmStatus(announcement, "publish")} loading={busy === announcement.id} /> : null}
            {announcement.status === "PUBLISHED" ? <Button label="Archive" variant="secondary" onPress={() => confirmStatus(announcement, "archive")} loading={busy === announcement.id} /> : null}
          </View>
        </Card>
      )) : <View style={styles.empty}><EmptyState title="No announcements in your scope" body="Create the first notice for your campus, unit or family." action={<Button label="New announcement" onPress={startComposer} />} /></View>}

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>New announcement</Text>
              <Pressable onPress={() => setOpen(false)} accessibilityLabel="Close composer"><Ionicons name="close" size={22} color={colors.ink} /></Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Field label="Title" value={title} onChangeText={setTitle} placeholder="Enter your own title" />
              <Field label="Message" value={body} onChangeText={setBody} placeholder="Write the announcement" multiline />
              <Text style={styles.label}>Audience</Text>
              <View style={styles.chipRow}>
                {(options?.audiences ?? []).map((value) => (
                  <Chip key={value} label={AUDIENCE_LABELS[value] ?? value} active={audience === value} onPress={() => { setAudience(value); setCampusId(options?.campuses[0]?.id ?? ""); setUnitId(options?.units[0]?.id ?? ""); setFamilyId(options?.families[0]?.id ?? ""); setDcgGroupId(options?.dcgGroups[0]?.id ?? ""); }} />
                ))}
              </View>
              {scopeOptions.length ? (
                <>
                  <Text style={styles.label}>{audience === "UNIT" ? "Unit" : audience === "FAMILY" ? "Family" : audience === "DCG" ? "DCG cell" : "Campus"}</Text>
                  <View style={styles.chipRow}>
                    {scopeOptions.map((option) => <Chip key={option.id} label={option.name} active={selectedScope === option.id} onPress={() => setSelectedScope(option.id)} />)}
                  </View>
                </>
              ) : null}
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchLabel}>Pin to the top</Text>
                  <Text style={styles.switchHint}>Pinned notices appear first for the audience.</Text>
                </View>
                <Switch value={isPinned} onValueChange={setIsPinned} trackColor={{ false: colors.sand, true: `${colors.brand}66` }} thumbColor={isPinned ? colors.brand : colors.white} />
              </View>
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchLabel}>Publish immediately</Text>
                  <Text style={styles.switchHint}>Turn off to save as a draft for review.</Text>
                </View>
                <Switch value={publish} onValueChange={setPublish} trackColor={{ false: colors.sand, true: `${colors.brand}66` }} thumbColor={publish ? colors.brand : colors.white} />
              </View>
              <InlineError message={error} />
              <Button label={publish ? "Publish announcement" : "Save draft"} onPress={() => void submit()} loading={saving} />
              <Button label="Cancel" variant="ghost" onPress={() => setOpen(false)} style={{ marginTop: 6 }} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Page>
  );
}

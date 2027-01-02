import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Avatar, Badge, EmptyState, InlineError, Page } from "../../src/components/ui";
import { useAuth } from "../../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../../src/api/client";
import type { MobileAdminMember } from "../../src/types";
import { radius, type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 8, paddingBottom: 8 },
    back: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
    eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.6, textTransform: "uppercase", color: colors.pink },
    title: { marginTop: 2, fontSize: 30, fontWeight: "800", letterSpacing: -1, color: colors.ink },
    intro: { marginTop: 6, marginBottom: 14, fontSize: 12, lineHeight: 19, color: colors.muted },
    searchWrap: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 12, minHeight: 48 },
    search: { flex: 1, fontSize: 14, color: colors.ink },
    filters: { flexDirection: "row", gap: 6, marginTop: 8, flexWrap: "wrap" },
    filter: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
    filterActive: { backgroundColor: colors.brand, borderColor: colors.brand },
    filterText: { fontSize: 10, fontWeight: "800", color: colors.inkSoft },
    filterTextActive: { color: colors.onBrand },
    count: { marginTop: 14, marginBottom: 8, fontSize: 10, fontWeight: "800", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.8 },
    row: { flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 11, marginBottom: 6 },
    nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    name: { fontSize: 13, fontWeight: "800", color: colors.ink },
    meta: { marginTop: 2, fontSize: 10, color: colors.muted },
    contact: { marginTop: 2, fontSize: 9, color: colors.inkSoft },
    empty: { marginTop: 12 },
  });
}

export default function AdminMembersScreen() {
  const { token, user } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [query, setQuery] = useState("");
  const [campus, setCampus] = useState<"" | "GK" | "BOSSO">(user?.campusKey === "BOSSO" ? "BOSSO" : "GK");
  const [members, setMembers] = useState<MobileAdminMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (campus) params.set("campus", campus);
    const result = await apiFetch<{ members: MobileAdminMember[] }>(`/admin/members?${params.toString()}`, { token });
    setLoading(false);
    if (result.ok) {
      setMembers(result.data.members);
      setError(null);
    } else {
      setError(errorMessage(result.data));
    }
  }, [campus, query, token]);

  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 300);
    return () => clearTimeout(timer);
  }, [load]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.brand} />}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={20} color={colors.ink} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>People</Text>
          <Text style={styles.title}>Members.</Text>
        </View>
      </View>
      <Text style={styles.intro}>Contact details and gender-restricted records are returned only within your server-checked scope.</Text>
      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={18} color={colors.muted} />
        <TextInput value={query} onChangeText={setQuery} placeholder="Search name, unit or family" placeholderTextColor={colors.placeholder} autoCapitalize="words" style={styles.search} />
        {query ? <Pressable onPress={() => setQuery("")}><Ionicons name="close-circle" size={18} color={colors.muted} /></Pressable> : null}
      </View>
      <View style={styles.filters}>
        {(["GK", "BOSSO", ""] as const).map((option) => (
          <Pressable key={option || "all"} onPress={() => setCampus(option)} style={[styles.filter, campus === option ? styles.filterActive : null]}>
            <Text style={[styles.filterText, campus === option ? styles.filterTextActive : null]}>{option || "All campuses"}</Text>
          </Pressable>
        ))}
      </View>
      <InlineError message={error} />
      <Text style={styles.count}>{loading ? "Loading…" : `${members.length} ${members.length === 1 ? "member" : "members"}`}</Text>
      {members.length ? members.map((member) => (
        <View key={member.id} style={styles.row}>
          <Avatar uri={member.photoUrl} name={member.name} size={44} />
          <View style={{ flex: 1 }}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{member.name}</Text>
              <Badge label={member.status} tone={member.status === "ACTIVE" ? "green" : "amber"} />
            </View>
            <Text style={styles.meta}>{member.campusKey ?? "Campus"} · {member.academicLevel ? `${member.academicLevel}L` : "Level not set"}{member.familyName ? ` · ${member.familyName}` : ""}</Text>
            <Text style={styles.contact} numberOfLines={1}>{member.email}{member.phone ? ` · ${member.phone}` : ""}</Text>
            {member.unitNames.length ? <Text style={styles.contact} numberOfLines={1}>{member.unitNames.join(" · ")}</Text> : null}
          </View>
        </View>
      )) : <View style={styles.empty}><EmptyState title="No members found" body="Try a different search or campus filter." /></View>}
      <View style={{ height: 24 }} />
    </Page>
  );
}

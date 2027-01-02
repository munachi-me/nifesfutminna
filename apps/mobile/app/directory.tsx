import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Avatar, Badge, Button, EmptyState, InlineError, Page } from "../src/components/ui";
import { useAuth } from "../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../src/api/client";
import type { MobileDirectoryMember, MobileDirectoryResponse } from "../src/types";
import { type ThemeColors } from "../src/theme";
import { useTheme, useThemedStyles } from "../src/theme-context";

function MemberRow({ member, onPress }: { member: MobileDirectoryMember; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable onPress={onPress} style={styles.row}>
      <Avatar uri={member.photoUrl} name={member.name} size={48} />
      <View style={{ flex: 1 }}>
        <View style={styles.nameRow}>
          <Text style={styles.name}>{member.name}</Text>
          {member.isMainHouseExecutive ? <Badge label="Main House" tone="dark" /> : null}
        </View>
        <Text style={styles.meta}>{member.campusKey ?? "Campus"} · {member.academicLevel ? `${member.academicLevel}L` : "Level not set"}{member.familyName ? ` · ${member.familyName}` : ""}</Text>
        {member.unitNames.length ? <Text style={styles.units} numberOfLines={1}>{member.unitNames.join(" · ")}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={17} color={colors.muted} />
    </Pressable>
  );
}

export default function DirectoryScreen() {
  const { token, user } = useAuth();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [campus, setCampus] = useState<"" | "GK" | "BOSSO">(user?.campusKey === "BOSSO" ? "BOSSO" : "GK");
  const [level, setLevel] = useState("");
  const [data, setData] = useState<MobileDirectoryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async (page = 1, append = false) => {
    if (!token) return;
    const params = new URLSearchParams({ page: String(page) });
    if (query.trim()) params.set("q", query.trim());
    if (campus) params.set("campus", campus);
    if (level) params.set("level", level);
    const result = await apiFetch<MobileDirectoryResponse>(`/directory?${params.toString()}`, { token });
    if (result.ok) {
      setData((current) => append && current ? { ...result.data, members: [...current.members, ...result.data.members] } : result.data);
      setError(null);
    } else {
      setError(errorMessage(result.data));
    }
  }, [campus, level, query, token]);

  useEffect(() => {
    const timer = setTimeout(() => { void load(1); }, 300);
    return () => clearTimeout(timer);
  }, [load]);

  async function refresh() {
    setRefreshing(true);
    await load(1);
    setRefreshing(false);
  }

  async function loadMore() {
    if (!data || data.page >= data.pageCount) return;
    setLoadingMore(true);
    await load(data.page + 1, true);
    setLoadingMore(false);
  }

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.brand} />}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={20} color={colors.ink} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Find your people</Text>
          <Text style={styles.title}>Directory.</Text>
        </View>
      </View>
      <Text style={styles.intro}>Names, campus, department, level, family and units are visible to members. Contact details stay private unless the member shares them.</Text>

      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={18} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name"
          placeholderTextColor="#9a949e"
          autoCapitalize="words"
          style={styles.search}
        />
        {query ? <Pressable onPress={() => setQuery("")}><Ionicons name="close-circle" size={18} color={colors.muted} /></Pressable> : null}
      </View>

      <View style={styles.filters}>
        {(["GK", "BOSSO", ""] as const).map((option) => (
          <Pressable key={option || "all"} onPress={() => setCampus(option)} style={[styles.filter, campus === option ? styles.filterActive : null]}>
            <Text style={[styles.filterText, campus === option ? styles.filterTextActive : null]}>{option || "All campuses"}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.filters}>
        {(["", "100", "200", "300", "400", "500"] as const).map((option) => (
          <Pressable key={option || "all-levels"} onPress={() => setLevel(option)} style={[styles.levelFilter, level === option ? styles.filterActive : null]}>
            <Text style={[styles.filterText, level === option ? styles.filterTextActive : null]}>{option ? `${option}L` : "All levels"}</Text>
          </Pressable>
        ))}
      </View>

      <InlineError message={error} />
      <Text style={styles.count}>{data ? `${data.total} ${data.total === 1 ? "member" : "members"}` : "Searching…"}</Text>
      <View style={styles.list}>
        {data?.members.length ? data.members.map((member) => (
          <MemberRow key={member.id} member={member} onPress={() => router.push({ pathname: "/member/[memberId]", params: { memberId: member.id } })} />
        )) : <EmptyState title="No members found" body="Try a different name, campus or level." />}
      </View>
      {data && data.page < data.pageCount ? (
        <Button label="Load more" variant="secondary" onPress={() => void loadMore()} loading={loadingMore} style={{ marginTop: 12 }} />
      ) : null}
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
  searchWrap: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 12, minHeight: 48 },
  search: { flex: 1, fontSize: 14, color: colors.ink },
  filters: { flexDirection: "row", gap: 6, marginTop: 8, flexWrap: "wrap" },
  filter: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: "#11101633", backgroundColor: colors.white },
  levelFilter: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: "#11101633", backgroundColor: colors.white },
  filterActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  filterText: { fontSize: 10, fontWeight: "800", color: colors.inkSoft },
  filterTextActive: { color: colors.white },
  count: { marginTop: 14, marginBottom: 8, fontSize: 10, fontWeight: "800", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.8 },
  list: { gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 12 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontSize: 14, fontWeight: "800", color: colors.ink },
  meta: { marginTop: 2, fontSize: 10, color: colors.muted },
  units: { marginTop: 2, fontSize: 9, color: colors.pink, fontWeight: "700" },
  });
}

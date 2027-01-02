import { useCallback, useState } from "react";
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Badge, Button, Card, EmptyState, InlineError, Page, Segmented } from "../../src/components/ui";
import { useAuth } from "../../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../../src/api/client";
import type { CommunityResponse } from "../../src/types";
import { radius, type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

type Tab = "units" | "families" | "dcg";

export default function CommunityScreen() {
  const { token, user } = useAuth();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("units");
  const [data, setData] = useState<CommunityResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [acting, setActing] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    const result = await apiFetch<CommunityResponse>("/community", { token });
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

  async function act(path: string, success: string) {
    if (!token) return;
    setActing(path);
    setError(null);
    const result = await apiFetch<{ error?: string }>(path, { method: "POST", token });
    setActing(null);
    if (!result.ok) {
      setError(errorMessage(result.data));
      return;
    }
    Alert.alert("Done", success);
    await load();
  }

  function confirm(title: string, message: string, onConfirm: () => void) {
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel" },
      { text: "Continue", onPress: onConfirm },
    ]);
  }

  const admin = (data?.user ?? user)?.adminPositions ?? [];

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.pink} />}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>Belonging</Text>
          <Text style={styles.title}>My community.</Text>
        </View>
        <Pressable onPress={() => router.push("/directory")} style={styles.iconButton}>
          <Ionicons name="search-outline" size={20} color={colors.ink} />
        </Pressable>
      </View>
      <Text style={styles.intro}>Units and families are campus-specific. Unit and family membership needs the relevant head&apos;s approval.</Text>

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "units", label: "Units" },
          { value: "families", label: "Families" },
          { value: "dcg", label: "DCG" },
        ]}
      />
      <InlineError message={error} />

      {admin.length ? (
        <Pressable onPress={() => router.push("/admin")} style={styles.adminCard}>
          <View style={styles.adminIcon}><Ionicons name="shield-checkmark-outline" size={20} color={colors.pink} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.adminTitle}>Leadership tools</Text>
            <Text style={styles.adminBody}>{admin.map((position) => position.label).slice(0, 2).join(" · ")}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.white} />
        </Pressable>
      ) : null}

      {tab === "units" ? (
        <View style={styles.list}>
          {data?.units.length ? data.units.map((unit) => (
            <Card key={unit.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{unit.name}</Text>
                  <Text style={styles.cardSub}>{unit.headDesignation}{unit.alias ? ` · ${unit.alias}` : ""}</Text>
                </View>
                {unit.membershipStatus === "ACTIVE" ? <Badge label={unit.role === "HEAD" ? "Unit Head" : unit.role === "EXECUTIVE" ? "Executive" : "Member"} tone="green" /> : unit.membershipStatus === "PENDING" ? <Badge label="Pending" tone="amber" /> : <Badge label={`${unit.memberCount} members`} />}
              </View>
              {unit.description ? <Text style={styles.cardBody}>{unit.description}</Text> : null}
              <View style={styles.cardActions}>
                {unit.membershipStatus === "PENDING" && unit.pendingApplicationId ? (
                  <Button label="Withdraw application" variant="secondary" loading={acting === `/community/units/applications/${unit.pendingApplicationId}/withdraw`} onPress={() => confirm("Withdraw application", `Withdraw your application to ${unit.name}?`, () => void act(`/community/units/applications/${unit.pendingApplicationId}/withdraw`, "Application withdrawn."))} />
                ) : unit.membershipStatus === "ACTIVE" ? (
                  <Button label={unit.role === "HEAD" ? "Unit Head" : "Leave unit"} variant="secondary" disabled={unit.role === "HEAD"} loading={acting === `/community/units/${unit.id}/leave`} onPress={() => confirm("Leave unit", `Leave ${unit.name}? Your general membership is not affected.`, () => void act(`/community/units/${unit.id}/leave`, "You have left the unit."))} />
                ) : (
                  <Button label="Request to join" loading={acting === `/community/units/${unit.id}/apply`} onPress={() => confirm("Join unit", `Apply to ${unit.name}? The Unit Head will review your request.`, () => void act(`/community/units/${unit.id}/apply`, "Application sent to the Unit Head."))} />
                )}
              </View>
            </Card>
          )) : <EmptyState title="No units loaded" body="Pull down to refresh the campus units." />}
        </View>
      ) : null}

      {tab === "families" ? (
        <View style={styles.list}>
          {data?.families.length ? data.families.map((family) => (
            <Card key={family.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{family.name}{family.isPlaceholder ? " (unnamed)" : ""}</Text>
                  <Text style={styles.cardSub}>{family.level}L forum{family.headName ? ` · Head: ${family.headName}` : ""}</Text>
                </View>
                {family.fybCord ? <Badge label="FYB Cord" tone="dark" /> : null}
                {family.membershipStatus === "ACTIVE" ? <Badge label={family.role === "HEAD" ? "Family Head" : "Member"} tone="green" /> : family.membershipStatus === "PENDING" ? <Badge label="Pending" tone="amber" /> : null}
              </View>
              <Text style={styles.cardBody}>{family.memberCount} {family.memberCount === 1 ? "member" : "members"} in this campus family.</Text>
              <View style={styles.cardActions}>
                {family.membershipStatus === "PENDING" ? (
                  <Button label="Awaiting Family Head" variant="secondary" disabled />
                ) : family.membershipStatus === "ACTIVE" ? (
                  <Button label="Family member" variant="secondary" disabled />
                ) : (
                  <Button label="Request to join" loading={acting === `/community/families/${family.id}/apply`} onPress={() => confirm("Join family", `Apply to ${family.name}? The Family Head will review your request.`, () => void act(`/community/families/${family.id}/apply`, "Application sent to the Family Head."))} />
                )}
              </View>
            </Card>
          )) : <EmptyState title="No families loaded" body="Families are created per campus and academic level." />}
        </View>
      ) : null}

      {tab === "dcg" ? (
        <View style={styles.list}>
          {data?.dcgGroups.length ? data.dcgGroups.map((group) => (
            <Card key={group.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{group.name}</Text>
                  <Text style={styles.cardSub}>{group.locationName ?? "Location to be confirmed"} · {group.memberCount} members</Text>
                </View>
                {group.membershipStatus === "ACTIVE" ? <Badge label="Member" tone="green" /> : group.membershipStatus === "PENDING" ? <Badge label="Pending" tone="amber" /> : null}
              </View>
              {group.description ? <Text style={styles.cardBody}>{group.description}</Text> : null}
              <View style={styles.cardActions}>
                {group.membershipStatus === "ACTIVE" ? <Button label="DCG member" variant="secondary" disabled /> : group.membershipStatus === "PENDING" ? <Button label="Awaiting facilitator" variant="secondary" disabled /> : <Button label="Request to join" loading={acting === `/community/dcg/${group.id}/join`} onPress={() => confirm("Join DCG", `Request to join ${group.name}?`, () => void act(`/community/dcg/${group.id}/join`, "Request sent to the DCG facilitators."))} />}
              </View>
            </Card>
          )) : <EmptyState title="No DCG groups here" body="DCG currently operates at GK Campus. If you are at Bosso, watch for campus updates." />}
        </View>
      ) : null}
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 8, paddingBottom: 8 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.pink },
  title: { marginTop: 3, fontSize: 32, fontWeight: "800", letterSpacing: -1.2, color: colors.ink },
  iconButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  intro: { marginTop: 6, marginBottom: 16, fontSize: 12, lineHeight: 19, color: colors.muted },
  adminCard: { marginTop: 12, backgroundColor: colors.hero, borderRadius: radius.md, padding: 14, flexDirection: "row", alignItems: "center", gap: 10 },
  adminIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.pinkWash, alignItems: "center", justifyContent: "center" },
  adminTitle: { fontSize: 13, fontWeight: "800", color: colors.heroText },
  adminBody: { marginTop: 2, fontSize: 10, color: colors.heroMuted },
  list: { marginTop: 12, gap: 8 },
  card: { padding: 15 },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  cardTitle: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3, color: colors.ink },
  cardSub: { marginTop: 3, fontSize: 10, lineHeight: 15, color: colors.muted },
  cardBody: { marginTop: 8, fontSize: 12, lineHeight: 18, color: colors.muted },
  cardActions: { marginTop: 12, flexDirection: "row", flexWrap: "wrap", gap: 8 },
  });
}

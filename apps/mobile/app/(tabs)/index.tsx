import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Avatar, Button, Card, EmptyState, InlineError, Page, SectionHeader, Stat } from "../../src/components/ui";
import { useAuth } from "../../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../../src/api/client";
import type { MobileDashboard } from "../../src/types";
import { radius, type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

function shortDate(value: string) {
  const date = new Date(value);
  return date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

function time(value: string) {
  return new Date(value).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export default function HomeScreen() {
  const { user, token, refresh: refreshUser } = useAuth();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const [data, setData] = useState<MobileDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    const result = await apiFetch<MobileDashboard>("/dashboard", { token });
    if (result.ok) {
      setData(result.data);
      setError(null);
    } else {
      setError(errorMessage(result.data));
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        await load();
        if (active) setLoading(false);
      })();
      return () => {
        active = false;
      };
    }, [load]),
  );

  async function refresh() {
    setRefreshing(true);
    await Promise.all([load(), refreshUser()]);
    setRefreshing(false);
  }

  if (loading && !data) {
    return (
      <Page scroll={false}>
        <View style={styles.loading}><Text style={styles.loadingText}>Gathering your fellowship updates…</Text></View>
      </Page>
    );
  }

  const firstName = (data?.user.name ?? user?.name ?? "friend").split(" ")[0];
  const campus = data?.user.campusName ?? user?.campusName ?? "NIFES FUTMinna";

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.pink} />}>
      <View style={styles.topBar}>
        <View>
          <Text style={styles.brand}>NIFES FUTMinna</Text>
          <Text style={styles.campus}>{campus}</Text>
        </View>
        <View style={styles.topActions}>
          {user?.adminPositions.length ? (
            <Pressable onPress={() => router.push("/admin")} style={styles.iconButton} accessibilityLabel="Open admin portal">
              <Ionicons name="shield-checkmark-outline" size={19} color={colors.brand} />
            </Pressable>
          ) : null}
          <Pressable onPress={() => router.push("/(tabs)/notifications")} style={styles.iconButton} accessibilityLabel="Open notifications">
            <Ionicons name="notifications-outline" size={20} color={colors.ink} />
            {data?.unreadNotifications ? <View style={styles.dot} /> : null}
          </Pressable>
          <Pressable onPress={() => router.push("/(tabs)/more")} accessibilityLabel="Open account menu">
            <Avatar uri={data?.user.photoUrl ?? user?.photoUrl} name={data?.user.name ?? user?.name ?? "Member"} size={42} />
          </Pressable>
        </View>
      </View>

      <InlineError message={error} />

      <View style={styles.hero}>
        <View style={styles.heroGlow} />
        <Text style={styles.heroEyebrow}>Welcome back</Text>
        <Text style={styles.heroTitle}>Hello, {firstName}.</Text>
        <Text style={styles.heroBody}>
          {data?.birthdays.today.length
            ? `${data.birthdays.today.length} ${data.birthdays.today.length === 1 ? "birthday" : "birthdays"} today. Send a note and make someone's day.`
            : "Stay rooted in the Word, connected to your people and ready for what God is doing on campus."}
        </Text>
        <View style={styles.heroActions}>
          <Button label="Upcoming programs" variant="light" onPress={() => router.push("/programs")} style={styles.heroButton} />
          <Button label="Check in" variant="ghost" onPress={() => router.push("/attendance")} style={styles.heroGhost} />
        </View>
      </View>

      <View style={styles.stats}>
        <Stat label="Attendance" value={data?.attendance.rate == null ? "—" : `${Math.round(data.attendance.rate)}%`} tone="green" />
        <Stat label="Unread" value={data?.unreadNotifications ?? 0} tone="pink" />
        <Stat label="Notes" value={data?.notes.receivedUnread ?? 0} tone="amber" />
      </View>

      <View style={styles.quickGrid}>
        {[
          { label: "Programs", icon: "calendar-outline" as const, href: "/programs" },
          { label: "Attendance", icon: "qr-code-outline" as const, href: "/attendance" },
          { label: "Directory", icon: "search-outline" as const, href: "/directory" },
          { label: "Notices", icon: "megaphone-outline" as const, href: "/(tabs)/announcements" },
          { label: "My community", icon: "people-outline" as const, href: "/(tabs)/community" },
        ].map((item) => (
          <Pressable key={item.label} onPress={() => router.push(item.href as never)} style={styles.quickCard}>
            <View style={styles.quickIcon}><Ionicons name={item.icon} size={20} color={colors.pink} /></View>
            <Text style={styles.quickLabel}>{item.label}</Text>
          </Pressable>
        ))}
      </View>

      <SectionHeader
        title="Next up"
        action={<Pressable onPress={() => router.push("/programs")}><Text style={styles.link}>See all</Text></Pressable>}
      />
      {data?.upcomingPrograms.length ? (
        data.upcomingPrograms.slice(0, 3).map((program) => (
          <Pressable key={program.id} onPress={() => router.push({ pathname: "/programs", params: { focus: program.id } })}>
            <Card style={styles.programCard}>
              <View style={styles.dateBadge}>
                <Text style={styles.dateDay}>{new Date(program.startsAt).getDate()}</Text>
                <Text style={styles.dateMonth}>{new Date(program.startsAt).toLocaleDateString(undefined, { month: "short" }).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.programTitle}>{program.title}</Text>
                <Text style={styles.programMeta}>{shortDate(program.startsAt)} · {time(program.startsAt)}{program.location ? ` · ${program.location}` : ""}</Text>
                {program.registered ? <Text style={styles.registered}>You are registered</Text> : null}
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Card>
          </Pressable>
        ))
      ) : (
        <EmptyState title="No upcoming programs yet" body="Campus, unit and family programs will appear here when leaders publish them." />
      )}

      <SectionHeader
        title="Announcements"
        action={<Pressable onPress={() => router.push("/(tabs)/announcements")}><Text style={styles.link}>All notices</Text></Pressable>}
      />
      {data?.announcements.length ? (
        data.announcements.slice(0, 4).map((announcement) => (
          <Card key={announcement.id} style={styles.announcementCard}>
            <View style={styles.announcementTop}>
              <Text style={styles.announcementTitle}>{announcement.title}</Text>
              {announcement.isPinned ? <Text style={styles.pin}>PINNED</Text> : null}
            </View>
            <Text style={styles.announcementBody} numberOfLines={3}>{announcement.body}</Text>
            <Text style={styles.announcementMeta}>{shortDate(announcement.createdAt)} · {announcement.audience.replaceAll("_", " ").toLowerCase()}</Text>
          </Card>
        ))
      ) : (
        <EmptyState title="No announcements yet" body="Check back soon for campus, unit and family notices." />
      )}

      <SectionHeader
        title="Birthdays"
        action={<Pressable onPress={() => router.push("/(tabs)/birthdays")}><Text style={styles.link}>Celebrate</Text></Pressable>}
      />
      {data?.birthdays.today.length || data?.birthdays.week.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.birthdayRow}>
          {[...(data?.birthdays.today ?? []), ...(data?.birthdays.week ?? [])].slice(0, 8).map((member) => (
            <Pressable key={`${member.id}-${member.occurrenceLabel ?? "today"}`} onPress={() => router.push({ pathname: "/member/[memberId]", params: { memberId: member.id, celebrate: "1" } })} style={styles.birthdayCard}>
              <Avatar uri={member.photoUrl} name={member.name} size={54} />
              <Text style={styles.birthdayName} numberOfLines={1}>{member.name.split(" ")[0]}</Text>
              <Text style={styles.birthdayMeta}>{member.occurrenceLabel ?? "Today"}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <EmptyState title="No birthdays nearby" body="Birthday lists respect each member's privacy settings." />
      )}
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: { color: colors.muted, fontSize: 13, fontWeight: "700" },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 8, paddingBottom: 14 },
  brand: { fontSize: 17, fontWeight: "900", letterSpacing: -0.4, color: colors.ink },
  campus: { fontSize: 10, fontWeight: "700", color: colors.muted, marginTop: 2, textTransform: "uppercase", letterSpacing: 1 },
  topActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: 9, right: 10, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.pinkBright, borderWidth: 1, borderColor: colors.white },
  hero: { backgroundColor: colors.hero, borderRadius: radius.lg, padding: 22, overflow: "hidden", marginBottom: 12 },
  heroGlow: { position: "absolute", width: 210, height: 210, borderRadius: 105, backgroundColor: `${colors.pinkBright}44`, top: -90, right: -70 },
  heroEyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.6, textTransform: "uppercase", color: colors.heroAccent },
  heroTitle: { marginTop: 7, fontSize: 34, fontWeight: "800", letterSpacing: -1.2, color: colors.heroText },
  heroBody: { marginTop: 8, fontSize: 12, lineHeight: 19, color: colors.heroMuted, maxWidth: 300 },
  heroActions: { flexDirection: "row", gap: 8, marginTop: 18 },
  heroButton: { flex: 1 },
  heroGhost: { borderWidth: 1, borderColor: colors.heroMuted },
  stats: { flexDirection: "row", gap: 8, marginTop: 4 },
  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  quickCard: { width: "48.5%", backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 13, flexDirection: "row", alignItems: "center", gap: 10 },
  quickIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.pinkWash, alignItems: "center", justifyContent: "center" },
  quickLabel: { fontSize: 12, fontWeight: "800", color: colors.ink },
  link: { fontSize: 11, fontWeight: "900", color: colors.pink },
  programCard: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8, padding: 12 },
  dateBadge: { width: 50, height: 54, borderRadius: 14, backgroundColor: colors.sand, alignItems: "center", justifyContent: "center" },
  dateDay: { fontSize: 20, fontWeight: "900", color: colors.ink },
  dateMonth: { fontSize: 8, fontWeight: "900", color: colors.pink, letterSpacing: 1 },
  programTitle: { fontSize: 14, fontWeight: "800", color: colors.ink },
  programMeta: { marginTop: 3, fontSize: 10, lineHeight: 15, color: colors.muted },
  registered: { marginTop: 4, fontSize: 10, fontWeight: "800", color: colors.green },
  announcementCard: { marginBottom: 8, padding: 14 },
  announcementTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  announcementTitle: { flex: 1, fontSize: 14, fontWeight: "800", color: colors.ink },
  pin: { fontSize: 8, fontWeight: "900", color: colors.pink, letterSpacing: 0.8 },
  announcementBody: { marginTop: 5, fontSize: 12, lineHeight: 18, color: colors.muted },
  announcementMeta: { marginTop: 8, fontSize: 9, fontWeight: "700", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.5 },
  birthdayRow: { gap: 8, paddingBottom: 4 },
  birthdayCard: { width: 92, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12, alignItems: "center", gap: 6 },
  birthdayName: { fontSize: 11, fontWeight: "800", color: colors.ink, maxWidth: 80 },
  birthdayMeta: { fontSize: 9, color: colors.pink, fontWeight: "800", textAlign: "center" },
  });
}

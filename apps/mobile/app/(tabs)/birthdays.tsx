import { useCallback, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Avatar, Badge, Card, EmptyState, InlineError, Page, SectionHeader } from "../../src/components/ui";
import { useAuth } from "../../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../../src/api/client";
import type { BirthdayView, MobileBirthdayNotesResponse, MobileBirthdayMember } from "../../src/types";
import { type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

function MemberRow({ member, onPress }: { member: MobileBirthdayMember; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable onPress={onPress} style={styles.memberRow}>
      <Avatar uri={member.photoUrl} name={member.name} size={46} />
      <View style={{ flex: 1 }}>
        <Text style={styles.memberName}>{member.name}</Text>
        <Text style={styles.memberMeta}>{member.campusKey} · {member.academicLevel ? `${member.academicLevel}L` : "Level not set"}{member.familyName ? ` · ${member.familyName}` : ""}</Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 4 }}>
        <Text style={styles.birthdayLabel}>{member.occurrenceLabel ?? member.birthdayLabel}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      </View>
    </Pressable>
  );
}

export default function BirthdaysScreen() {
  const { token } = useAuth();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const [view, setView] = useState<BirthdayView | null>(null);
  const [notes, setNotes] = useState<MobileBirthdayNotesResponse["summary"] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const [birthdays, noteData] = await Promise.all([
      apiFetch<BirthdayView>("/birthdays", { token }),
      apiFetch<MobileBirthdayNotesResponse>("/birthday-notes", { token }),
    ]);
    if (birthdays.ok) {
      setView(birthdays.data);
      setError(null);
    } else {
      setError(errorMessage(birthdays.data));
    }
    if (noteData.ok) setNotes(noteData.data.summary);
  }, [token]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function open(member: MobileBirthdayMember, celebrate = false) {
    router.push({ pathname: "/member/[memberId]", params: { memberId: member.id, ...(celebrate ? { celebrate: "1" } : {}) } });
  }

  return (
    <Page refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.brand} />}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>Celebrate</Text>
          <Text style={styles.title}>Birthdays.</Text>
        </View>
        <Pressable onPress={() => router.push("/notes")} style={styles.notesButton}>
          <Ionicons name="mail-unread-outline" size={20} color={colors.ink} />
          {notes?.receivedUnread ? <View style={styles.dot} /> : null}
        </Pressable>
      </View>
      <Text style={styles.intro}>Honour the people around you. Birthday visibility follows each member&apos;s privacy settings.</Text>
      <InlineError message={error} />

      <Card style={styles.ownCard}>
        <Text style={styles.ownEyebrow}>Your birthday</Text>
        <Text style={styles.ownTitle}>{view?.ownBirthdayLabel ?? "Add your birthday in Settings"}</Text>
        <Text style={styles.ownBody}>{view?.ownIsToday ? "Happy birthday! Your fellowship is celebrating you today." : `Showing ${view?.scopeLabel ?? "your campus"} birthdays.`}</Text>
        <Pressable onPress={() => router.push("/notes")} style={styles.notesLink}>
          <Text style={styles.notesLinkText}>{notes?.receivedTotal ?? 0} notes received</Text>
          <Ionicons name="arrow-forward" size={14} color={colors.pink} />
        </Pressable>
      </Card>

      <SectionHeader title="Today" />
      {view?.today.length ? (
        <View style={styles.list}>{view.today.map((member) => <MemberRow key={member.id} member={member} onPress={() => open(member, true)} />)}</View>
      ) : (
        <EmptyState title="No birthdays today" body="When someone in your circle celebrates, they will appear here." />
      )}

      <SectionHeader title="This week" />
      {view?.week.length ? (
        <View style={styles.list}>{view.week.map((member) => <MemberRow key={member.id} member={member} onPress={() => open(member)} />)}</View>
      ) : (
        <EmptyState title="A quiet week" body="No visible birthdays in the next seven days." />
      )}

      <SectionHeader title="This month" />
      {view?.month.length ? (
        <View style={styles.list}>{view.month.map((member) => <MemberRow key={member.id} member={member} onPress={() => open(member)} />)}</View>
      ) : (
        <EmptyState title="Nothing else this month" body="Check back as members update their profiles." />
      )}
      <View style={{ height: 24 }} />
      <Badge label="Private by design" tone="neutral" />
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 8, paddingBottom: 8 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.pink },
  title: { marginTop: 3, fontSize: 32, fontWeight: "800", letterSpacing: -1.2, color: colors.ink },
  notesButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: 9, right: 10, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.pinkBright, borderWidth: 1, borderColor: colors.white },
  intro: { marginTop: 6, marginBottom: 14, fontSize: 12, lineHeight: 19, color: colors.muted },
  ownCard: { backgroundColor: colors.ink, borderColor: colors.ink },
  ownEyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.5, textTransform: "uppercase", color: "#ff9bce" },
  ownTitle: { marginTop: 5, fontSize: 24, fontWeight: "800", letterSpacing: -0.7, color: colors.white },
  ownBody: { marginTop: 6, fontSize: 12, lineHeight: 18, color: "#ffffffb0" },
  notesLink: { marginTop: 14, flexDirection: "row", alignItems: "center", gap: 6 },
  notesLinkText: { fontSize: 11, fontWeight: "800", color: "#ff9bce" },
  list: { gap: 6 },
  memberRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 12 },
  memberName: { fontSize: 14, fontWeight: "800", color: colors.ink },
  memberMeta: { marginTop: 2, fontSize: 10, color: colors.muted },
  birthdayLabel: { fontSize: 9, fontWeight: "800", color: colors.pink, maxWidth: 78, textAlign: "right" },
  });
}

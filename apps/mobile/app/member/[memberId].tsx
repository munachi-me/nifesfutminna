import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Avatar, Badge, Button, Card, InlineError, Page, Segmented } from "../../src/components/ui";
import { useAuth } from "../../src/auth/AuthProvider";
import { apiFetch, errorMessage } from "../../src/api/client";
import type { MobileDirectoryMember } from "../../src/types";
import { type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

type Privacy = "PUBLIC" | "CELEBRANT_ONLY" | "ANONYMOUS";

export default function MemberScreen() {
  const { memberId, celebrate } = useLocalSearchParams<{ memberId: string; celebrate?: string }>();
  const { token, user } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [member, setMember] = useState<MobileDirectoryMember | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [privacy, setPrivacy] = useState<Privacy>("PUBLIC");
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    if (!token || !memberId) return;
    const result = await apiFetch<{ member: MobileDirectoryMember }>(`/directory/${memberId}`, { token });
    if (result.ok) {
      setMember(result.data.member);
      setError(null);
    } else {
      setError(errorMessage(result.data));
    }
  }, [memberId, token]);

  useEffect(() => { void load(); }, [load]);

  async function sendNote() {
    if (!token || !member || !message.trim()) return;
    setSending(true);
    setError(null);
    const idempotencyKey = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const result = await apiFetch<{ error?: string }>("/birthday-notes", {
      method: "POST",
      token,
      body: { recipientId: member.id, message: message.trim(), privacy, idempotencyKey },
    });
    setSending(false);
    if (!result.ok) {
      setError(errorMessage(result.data));
      return;
    }
    setMessage("");
    Alert.alert("Note sent", "Your birthday note has been delivered.");
  }

  if (!member) {
    return (
      <Page>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={20} color={colors.ink} /></Pressable>
        <InlineError message={error} />
        <Text style={styles.loading}>Loading member…</Text>
      </Page>
    );
  }

  return (
    <Page>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={20} color={colors.ink} /></Pressable>
        <Text style={styles.eyebrow}>Member profile</Text>
      </View>
      <InlineError message={error} />

      <Card style={styles.profileCard}>
        <View style={styles.profileTop}>
          <Avatar uri={member.photoUrl} name={member.name} size={82} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{member.name}</Text>
            <Text style={styles.meta}>{member.campusName ?? member.campusKey ?? "Campus"} · {member.academicLevel ? `${member.academicLevel}L` : "Level not set"}</Text>
            <Text style={styles.meta}>{member.department ?? "Department not set"}</Text>
            {member.familyName ? <Text style={styles.family}>{member.familyName} family</Text> : null}
          </View>
        </View>
        <View style={styles.tagRow}>
          {member.tags.length ? member.tags.map((tag) => <Badge key={tag.key} label={tag.name} tone="pink" />) : <Badge label="Member" />}
        </View>
        {member.unitNames.length ? (
          <View style={styles.unitsBlock}>
            <Text style={styles.sectionLabel}>Units</Text>
            <Text style={styles.unitsText}>{member.unitNames.join(" · ")}</Text>
          </View>
        ) : null}
        {member.phone ? (
          <View style={styles.unitsBlock}>
            <Text style={styles.sectionLabel}>Contact</Text>
            <Text style={styles.unitsText}>{member.phone}</Text>
          </View>
        ) : null}
      </Card>

      {celebrate === "1" && member.id !== user?.id ? (
        <Card style={styles.noteCard}>
          <Text style={styles.noteTitle}>Send a birthday note</Text>
          <Text style={styles.noteBody}>Keep it kind and Christ-honouring. Notes expire after the celebration window.</Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Write a short note…"
            placeholderTextColor="#9a949e"
            multiline
            maxLength={500}
            style={styles.noteInput}
          />
          <Text style={styles.counter}>{message.length}/500</Text>
          <Segmented
            value={privacy}
            onChange={setPrivacy}
            options={[
              { value: "PUBLIC", label: "With name" },
              { value: "CELEBRANT_ONLY", label: "Celebrant only" },
              { value: "ANONYMOUS", label: "Anonymous" },
            ]}
          />
          <Button label="Send note" onPress={() => void sendNote()} loading={sending} disabled={!message.trim()} style={{ marginTop: 12 }} />
        </Card>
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
  loading: { marginTop: 20, fontSize: 13, color: colors.muted },
  profileCard: { marginTop: 8 },
  profileTop: { flexDirection: "row", gap: 14, alignItems: "center" },
  name: { fontSize: 24, fontWeight: "800", letterSpacing: -0.8, color: colors.ink },
  meta: { marginTop: 3, fontSize: 11, color: colors.muted },
  family: { marginTop: 4, fontSize: 11, fontWeight: "800", color: colors.pink },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 14 },
  unitsBlock: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  sectionLabel: { fontSize: 9, fontWeight: "900", color: colors.muted, textTransform: "uppercase", letterSpacing: 1 },
  unitsText: { marginTop: 4, fontSize: 12, lineHeight: 18, color: colors.inkSoft },
  noteCard: { marginTop: 12 },
  noteTitle: { fontSize: 17, fontWeight: "800", color: colors.ink },
  noteBody: { marginTop: 4, fontSize: 11, lineHeight: 17, color: colors.muted },
  noteInput: { minHeight: 100, borderRadius: 14, borderWidth: 1, borderColor: "#11101633", padding: 12, marginTop: 12, fontSize: 14, color: colors.ink, textAlignVertical: "top" },
  counter: { alignSelf: "flex-end", marginTop: 4, marginBottom: 10, fontSize: 9, color: colors.muted },
  });
}

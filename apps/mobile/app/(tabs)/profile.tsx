import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { useRouter } from "expo-router";
import { Avatar, Badge, Button, Card, Page, SectionHeader } from "../../src/components/ui";
import { useAuth } from "../../src/auth/AuthProvider";
import { type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

function MenuRow({ icon, label, detail, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; detail?: string; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable onPress={onPress} style={styles.menuRow}>
      <View style={styles.menuIcon}><Ionicons name={icon} size={19} color={colors.pink} /></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuLabel}>{label}</Text>
        {detail ? <Text style={styles.menuDetail}>{detail}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={17} color={colors.muted} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  if (!user) return null;

  function confirmSignOut() {
    Alert.alert("Sign out", "Sign out of this device? Your account stays active.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => void signOut() },
    ]);
  }

  return (
    <Page>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>Member profile</Text>
          <Text style={styles.title}>You.</Text>
        </View>
        <Pressable onPress={() => router.push("/settings")} style={styles.iconButton}><Ionicons name="settings-outline" size={20} color={colors.ink} /></Pressable>
      </View>

      <Card style={styles.profileCard}>
        <View style={styles.profileTop}>
          <Avatar uri={user.photoUrl} name={user.name} size={72} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{user.name}</Text>
            <Text style={styles.meta}>{user.campusName ?? "Campus not set"} · {user.academicLevel ? `${user.academicLevel}L` : "Level not set"}</Text>
            <Text style={styles.meta}>{user.department ?? "Department not set"}</Text>
          </View>
        </View>
        <View style={styles.tagRow}>
          {(user.tags.length ? user.tags : [{ key: "member", name: "Member" }]).map((tag) => <Badge key={tag.key} label={tag.name} tone={tag.key.includes("head") || tag.key.includes("president") ? "dark" : "pink"} />)}
        </View>
      </Card>

      <View style={styles.statRow}>
        <View style={styles.stat}><Text style={styles.statValue}>{user.units.filter((unit) => unit.status === "ACTIVE").length}</Text><Text style={styles.statLabel}>Units</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{user.families.filter((family) => family.status === "ACTIVE").length}</Text><Text style={styles.statLabel}>Family</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{user.dcgGroups.filter((group) => group.status === "ACTIVE").length}</Text><Text style={styles.statLabel}>DCG</Text></View>
      </View>

      <SectionHeader title="Memberships" />
      {user.units.filter((unit) => unit.status === "ACTIVE").map((unit) => (
        <View key={unit.id} style={styles.membershipRow}><Text style={styles.membershipName}>{unit.name}</Text><Text style={styles.membershipMeta}>{unit.role === "HEAD" ? "Unit Head" : unit.role === "EXECUTIVE" ? "Executive" : "Member"}</Text></View>
      ))}
      {user.families.filter((family) => family.status === "ACTIVE").map((family) => (
        <View key={family.id} style={styles.membershipRow}><Text style={styles.membershipName}>{family.name}</Text><Text style={styles.membershipMeta}>{family.level}L · {family.role === "HEAD" ? "Family Head" : "Member"}</Text></View>
      ))}
      {!user.units.some((unit) => unit.status === "ACTIVE") && !user.families.some((family) => family.status === "ACTIVE") ? <Text style={styles.emptyText}>No active unit or family membership yet. Visit Community to apply.</Text> : null}

      <SectionHeader title="Account" />
      <View style={styles.menu}>
        <MenuRow icon="create-outline" label="Edit profile" detail="Photo, level, department, birthday" onPress={() => router.push("/settings")} />
        <MenuRow icon="notifications-outline" label="Notifications" detail="Push and category preferences" onPress={() => router.push("/settings")} />
        <MenuRow icon="search-outline" label="Member directory" detail="Find someone in the fellowship" onPress={() => router.push("/directory")} />
        <MenuRow icon="calendar-outline" label="Programs" detail="Upcoming campus, unit and family events" onPress={() => router.push("/programs")} />
        <MenuRow icon="qr-code-outline" label="Attendance" detail="Your history and event check-in" onPress={() => router.push("/attendance")} />
        {user.adminPositions.length ? <MenuRow icon="shield-checkmark-outline" label="Leadership tools" detail={user.adminPositions.map((position) => position.label).join(" · ")} onPress={() => router.push("/admin")} /> : null}
      </View>

      <SectionHeader title="Privacy & support" />
      <View style={styles.menu}>
        <MenuRow icon="lock-closed-outline" label="Privacy notice" onPress={() => void WebBrowser.openBrowserAsync("https://nifesfutminna.com.ng/privacy")} />
        <MenuRow icon="help-circle-outline" label="Contact the fellowship" onPress={() => void WebBrowser.openBrowserAsync("https://nifesfutminna.com.ng/contact")} />
      </View>

      <Button label="Sign out" variant="danger" onPress={confirmSignOut} style={{ marginTop: 24 }} />
      <Text style={styles.version}>NIFES FUTMinna app · v1.0.0</Text>
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 8, paddingBottom: 8 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.pink },
  title: { marginTop: 3, fontSize: 32, fontWeight: "800", letterSpacing: -1.2, color: colors.ink },
  iconButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  profileCard: { marginTop: 8 },
  profileTop: { flexDirection: "row", gap: 14, alignItems: "center" },
  name: { fontSize: 21, fontWeight: "800", letterSpacing: -0.5, color: colors.ink },
  meta: { marginTop: 3, fontSize: 11, color: colors.muted },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 14 },
  statRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  stat: { flex: 1, backgroundColor: colors.white, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 12, alignItems: "center" },
  statValue: { fontSize: 22, fontWeight: "800", color: colors.ink },
  statLabel: { fontSize: 9, fontWeight: "800", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.8, marginTop: 2 },
  membershipRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  membershipName: { fontSize: 13, fontWeight: "700", color: colors.ink },
  membershipMeta: { fontSize: 10, color: colors.muted, fontWeight: "600" },
  emptyText: { fontSize: 12, lineHeight: 18, color: colors.muted, marginTop: 8 },
  menu: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 13, borderBottomWidth: 1, borderBottomColor: colors.line },
  menuIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.pinkWash, alignItems: "center", justifyContent: "center" },
  menuLabel: { fontSize: 13, fontWeight: "800", color: colors.ink },
  menuDetail: { marginTop: 2, fontSize: 10, color: colors.muted },
  version: { textAlign: "center", marginTop: 18, fontSize: 10, color: colors.muted },
  });
}

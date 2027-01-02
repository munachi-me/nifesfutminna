import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { useRouter } from "expo-router";
import { Avatar, Badge, Button, Card, Page, SectionHeader } from "../../src/components/ui";
import { PortalSwitcher } from "../../src/components/PortalSwitcher";
import { useAuth } from "../../src/auth/AuthProvider";
import { hasAdminPortal } from "../../src/portal";
import { radius, type ThemeColors } from "../../src/theme";
import { useTheme, useThemedStyles } from "../../src/theme-context";

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 8, paddingBottom: 8 },
    eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.6, textTransform: "uppercase", color: colors.pink },
    title: { marginTop: 3, fontSize: 30, fontWeight: "800", letterSpacing: -1, color: colors.ink },
    iconButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
    profileCard: { marginTop: 8 },
    profileTop: { flexDirection: "row", gap: 14, alignItems: "center" },
    name: { fontSize: 20, fontWeight: "800", letterSpacing: -0.4, color: colors.ink },
    meta: { marginTop: 3, fontSize: 11, color: colors.muted },
    tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12 },
    statRow: { flexDirection: "row", gap: 8, marginTop: 10 },
    stat: { flex: 1, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12, alignItems: "center" },
    statValue: { fontSize: 21, fontWeight: "800", color: colors.ink },
    statLabel: { fontSize: 9, fontWeight: "800", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.7, marginTop: 2 },
    menu: { backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
    menuRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 13, borderBottomWidth: 1, borderBottomColor: colors.line },
    menuIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.brandSoft, alignItems: "center", justifyContent: "center" },
    menuLabel: { fontSize: 13, fontWeight: "800", color: colors.ink },
    menuDetail: { marginTop: 2, fontSize: 10, color: colors.muted },
    adminBanner: { marginTop: 12, backgroundColor: colors.hero, borderRadius: radius.lg, padding: 16, flexDirection: "row", alignItems: "center", gap: 12 },
    adminIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
    adminTitle: { fontSize: 13, fontWeight: "800", color: colors.heroText },
    adminBody: { marginTop: 2, fontSize: 10, lineHeight: 15, color: colors.heroMuted },
    version: { textAlign: "center", marginTop: 18, fontSize: 10, color: colors.muted },
  });
}

function MenuRow({
  icon,
  label,
  detail,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  detail?: string;
  onPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={styles.menuRow} accessibilityRole="button">
      <View style={styles.menuIcon}><Ionicons name={icon} size={18} color={colors.brand} /></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuLabel}>{label}</Text>
        {detail ? <Text style={styles.menuDetail}>{detail}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.muted} />
    </Pressable>
  );
}

export default function MoreScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  if (!user) return null;

  const admin = hasAdminPortal(user);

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
          <Text style={styles.eyebrow}>Account & tools</Text>
          <Text style={styles.title}>More.</Text>
        </View>
        <Pressable onPress={() => router.push("/settings")} style={styles.iconButton} accessibilityLabel="Open settings">
          <Ionicons name="settings-outline" size={20} color={colors.ink} />
        </Pressable>
      </View>

      <Card style={styles.profileCard}>
        <View style={styles.profileTop}>
          <Avatar uri={user.photoUrl} name={user.name} size={68} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{user.name}</Text>
            <Text style={styles.meta}>{user.campusName ?? "Campus not set"} · {user.academicLevel ? `${user.academicLevel}L` : "Level not set"}</Text>
            <Text style={styles.meta}>{user.department ?? "Department not set"}</Text>
          </View>
        </View>
        <View style={styles.tagRow}>
          {(user.tags.length ? user.tags : [{ key: "member", name: "Member" }]).map((tag) => (
            <Badge key={tag.key} label={tag.name} tone={tag.key.includes("head") || tag.key.includes("president") ? "dark" : "pink"} />
          ))}
        </View>
      </Card>

      <View style={styles.statRow}>
        <View style={styles.stat}><Text style={styles.statValue}>{user.units.filter((unit) => unit.status === "ACTIVE").length}</Text><Text style={styles.statLabel}>Units</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{user.families.filter((family) => family.status === "ACTIVE").length}</Text><Text style={styles.statLabel}>Family</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{user.dcgGroups.filter((group) => group.status === "ACTIVE").length}</Text><Text style={styles.statLabel}>DCG</Text></View>
      </View>

      <SectionHeader title="Workspace" />
      <PortalSwitcher current="member" />
      {admin ? (
        <Pressable onPress={() => router.push("/admin")} style={styles.adminBanner} accessibilityRole="button">
          <View style={styles.adminIcon}><Ionicons name="shield-checkmark-outline" size={19} color="#ffffff" /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.adminTitle}>Open admin portal</Text>
            <Text style={styles.adminBody} numberOfLines={2}>{user.adminPositions.map((position) => position.label).join(" · ")}</Text>
          </View>
          <Ionicons name="arrow-forward" size={18} color="#ffffff" />
        </Pressable>
      ) : null}

      <SectionHeader title="Your fellowship" />
      <View style={styles.menu}>
        <MenuRow icon="search-outline" label="Member directory" detail="Find someone in the fellowship" onPress={() => router.push("/directory")} />
        <MenuRow icon="calendar-outline" label="Programs" detail="Upcoming campus, unit and family events" onPress={() => router.push("/programs")} />
        <MenuRow icon="gift-outline" label="Birthdays" detail="Celebrate members and read your notes" onPress={() => router.push("/(tabs)/birthdays")} />
        <MenuRow icon="mail-unread-outline" label="Birthday notes" detail="Notes sent to you and today's celebrants" onPress={() => router.push("/notes")} />
        <MenuRow icon="notifications-outline" label="Inbox" detail="Membership, program and attendance updates" onPress={() => router.push("/(tabs)/notifications")} />
      </View>

      <SectionHeader title="Requests & records" />
      <View style={styles.menu}>
        <MenuRow icon="hand-left-outline" label="Prayer request" detail="Share a private request with the prayer team" onPress={() => router.push("/prayer-request")} />
        <MenuRow icon="construct-outline" label="Service request" detail="Ask a unit for media, technical or other support" onPress={() => router.push("/service-request")} />
        <MenuRow icon="ribbon-outline" label="Certificates" detail="Training completions and certificate codes" onPress={() => router.push("/certificates")} />
      </View>

      <SectionHeader title="Account" />
      <View style={styles.menu}>
        <MenuRow icon="create-outline" label="Edit profile" detail="Photo, level, department and birthday" onPress={() => router.push("/settings")} />
        <MenuRow icon="color-palette-outline" label="Appearance" detail="Light, dark or follow your device" onPress={() => router.push("/settings")} />
        <MenuRow icon="notifications-outline" label="Notification settings" detail="Push and category preferences" onPress={() => router.push("/settings")} />
        <MenuRow icon="lock-closed-outline" label="Privacy notice" onPress={() => void WebBrowser.openBrowserAsync("https://nifesfutminna.com.ng/privacy")} />
        <MenuRow icon="help-circle-outline" label="Contact the fellowship" onPress={() => void WebBrowser.openBrowserAsync("https://nifesfutminna.com.ng/contact")} />
      </View>

      <Button label="Sign out" variant="danger" onPress={confirmSignOut} style={{ marginTop: 24 }} />
      <Text style={styles.version}>NIFES FUTMinna app · v1.0.0</Text>
      <View style={{ height: 24 }} />
    </Page>
  );
}

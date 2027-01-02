import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Button, Card, Field, InlineError, Page, SectionHeader, Segmented } from "../src/components/ui";
import { DeveloperAttribution } from "../src/components/DeveloperAttribution";
import { useAuth } from "../src/auth/AuthProvider";
import { apiFetch, errorMessage, mediaUrl } from "../src/api/client";
import { registerPushDevice, unregisterPushDevice } from "../src/push/push";
import type { MobileNotificationPreferences } from "../src/types";
import { type ThemeColors } from "../src/theme";
import { useTheme, useThemedStyles } from "../src/theme-context";

const LEVELS = ["100", "200", "300", "400", "500"] as const;
const PREFERENCE_LABELS: Array<[keyof MobileNotificationPreferences, string, string]> = [
  ["inAppEnabled", "In-app notifications", "Show updates in your notification centre."],
  ["emailEnabled", "Email notifications", "Send important updates to your email address."],
  ["pushEnabled", "Device push notifications", "Send routine updates to installed devices."],
  ["applicationUpdates", "Membership applications", "Decisions on unit and family applications."],
  ["announcementUpdates", "Announcements", "Campus, unit and family notices."],
  ["programUpdates", "Programs and events", "New programs and reminders."],
  ["attendanceUpdates", "Attendance notices", "Check-in windows and corrections."],
  ["serviceUpdates", "Service requests", "Updates on external service requests."],
  ["birthdayUpdates", "Birthdays", "Birthday notes and celebration notices."],
];

export default function SettingsScreen() {
  const { user, token, updateProfile, refresh, busy, signOut } = useAuth();
  const { colors, mode, setMode } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [department, setDepartment] = useState(user?.department ?? "");
  const [location, setLocation] = useState(user?.location ?? "");
  const [level, setLevel] = useState(user?.academicLevel ?? "");
  const [day, setDay] = useState(user?.birthdayDay?.toString() ?? "");
  const [month, setMonth] = useState(user?.birthdayMonth?.toString() ?? "");
  const [photo, setPhoto] = useState<{ uri: string; base64: string; mimeType: string; name: string } | null>(null);
  const [prefs, setPrefs] = useState<MobileNotificationPreferences | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  const loadPrefs = useCallback(async () => {
    if (!token) return;
    const result = await apiFetch<{ preferences: MobileNotificationPreferences }>("/notification-preferences", { token });
    if (result.ok) setPrefs(result.data.preferences);
  }, [token]);

  useEffect(() => { void loadPrefs(); }, [loadPrefs]);

  async function choosePhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return setError("Allow photo library access to change your profile photo.");
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.7, base64: true });
    const asset = result.assets?.[0];
    const base64 = asset?.base64;
    if (result.canceled || !asset || !base64) return;
    setPhoto({ uri: asset.uri, base64, mimeType: asset.mimeType ?? "image/jpeg", name: asset.fileName ?? "profile.jpg" });
  }

  async function saveProfile() {
    setError(null);
    setSaved(null);
    setSaving(true);
    try {
      const result = await updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        department: department.trim(),
        location: location.trim(),
        academicLevel: level || undefined,
        birthdayDay: day ? Number(day) : undefined,
        birthdayMonth: month ? Number(month) : undefined,
      });
      if (!result.ok) return setError(errorMessage({ error: result.code }));
      if (photo && token) {
        const upload = await apiFetch<{ error?: string }>("/me/photo", { method: "POST", token, body: { photoBase64: photo.base64, photoMimeType: photo.mimeType, photoName: photo.name } });
        if (!upload.ok) return setError(errorMessage(upload.data));
        await refresh();
      }
      setPhoto(null);
      setSaved("Profile updated.");
    } finally {
      setSaving(false);
    }
  }

  async function savePrefs() {
    if (!token || !prefs) return;
    setSaving(true);
    setError(null);
    const result = await apiFetch<{ preferences: MobileNotificationPreferences; error?: string }>("/notification-preferences", { method: "PATCH", token, body: prefs });
    setSaving(false);
    if (!result.ok) return setError(errorMessage(result.data));
    setPrefs(result.data.preferences);
    setSaved("Notification preferences saved.");
  }

  async function enablePush() {
    if (!token) return;
    setPushBusy(true);
    const result = await registerPushDevice(token);
    setPushBusy(false);
    if (!result.ok) {
      setError(result.reason === "EAS_PROJECT_ID_MISSING" ? "Push is not configured for this build yet. Add the EAS project ID to the mobile build." : "Push permission was not granted or registration failed.");
      return;
    }
    Alert.alert("Push enabled", "This device will receive NIFES notifications.");
  }

  async function disablePush() {
    if (!token) return;
    setPushBusy(true);
    await unregisterPushDevice(token);
    setPushBusy(false);
    Alert.alert("Push disabled", "This device will no longer receive NIFES notifications.");
  }

  return (
    <Page>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={20} color={colors.ink} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Your account</Text>
          <Text style={styles.title}>Settings.</Text>
        </View>
      </View>
      <InlineError message={error} />
      {saved ? <View style={styles.saved}><Text style={styles.savedText}>{saved}</Text></View> : null}

      <SectionHeader title="Profile" />
      <Card>
        <Pressable onPress={() => void choosePhoto()} style={styles.photoRow}>
          {photo?.uri || user?.photoUrl ? <Image source={{ uri: photo?.uri ?? mediaUrl(user?.photoUrl) ?? undefined }} style={styles.photo} contentFit="cover" /> : <View style={styles.photoEmpty}><Text style={styles.photoEmptyText}>Photo</Text></View>}
          <View style={{ flex: 1 }}>
            <Text style={styles.photoTitle}>{photo ? "New photo selected" : "Change profile photo"}</Text>
            <Text style={styles.photoHint}>JPEG, PNG or WebP. Images are compressed before upload.</Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={colors.muted} />
        </Pressable>
        <Field label="Full name" value={name} onChangeText={setName} autoCapitalize="words" />
        <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Field label="Department" value={department} onChangeText={setDepartment} autoCapitalize="words" />
        <Field label="Location" value={location} onChangeText={setLocation} />
        <Text style={styles.label}>Academic level</Text>
        <View style={styles.levelRow}>
          {LEVELS.map((option) => (
            <Pressable key={option} onPress={() => setLevel(option)} style={[styles.level, level === option ? styles.levelActive : null]}>
              <Text style={[styles.levelText, level === option ? styles.levelTextActive : null]}>{option}L</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.birthdayRow}>
          <View style={{ flex: 1 }}><Field label="Birth day" value={day} onChangeText={(value) => setDay(value.replace(/\D/g, "").slice(0, 2))} keyboardType="number-pad" placeholder="DD" /></View>
          <View style={{ flex: 1 }}><Field label="Birth month" value={month} onChangeText={(value) => setMonth(value.replace(/\D/g, "").slice(0, 2))} keyboardType="number-pad" placeholder="MM" /></View>
        </View>
        <Button label="Save profile" onPress={() => void saveProfile()} loading={saving || busy} />
      </Card>

      <SectionHeader title="Appearance" />
      <Card>
        <Text style={styles.prefLabel}>Theme</Text>
        <Text style={styles.prefHint}>Choose a light or dark interface, or follow this device automatically.</Text>
        <View style={{ marginTop: 12 }}>
          <Segmented
            value={mode}
            onChange={(value) => void setMode(value)}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
              { value: "system", label: "System" },
            ]}
          />
        </View>
      </Card>

      <SectionHeader title="Notifications" />
      <Card>
        {prefs ? PREFERENCE_LABELS.map(([key, label, hint]) => (
          <View key={key} style={styles.prefRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.prefLabel}>{label}</Text>
              <Text style={styles.prefHint}>{hint}</Text>
            </View>
            <Switch
              value={Boolean(prefs[key])}
              onValueChange={(value) => setPrefs({ ...prefs, [key]: value })}
              trackColor={{ false: colors.sand, true: `${colors.brand}66` }}
              thumbColor={prefs[key] ? colors.brand : colors.white}
            />
          </View>
        )) : <Text style={styles.loading}>Loading preferences…</Text>}
        <Button label="Save preferences" onPress={() => void savePrefs()} loading={saving} style={{ marginTop: 12 }} />
      </Card>

      <SectionHeader title="This device" />
      <Card>
        <Text style={styles.prefLabel}>Push notifications</Text>
        <Text style={styles.prefHint}>Register this phone for program, membership and birthday alerts. You can disable it at any time.</Text>
        <View style={styles.pushActions}>
          <Button label="Enable push" onPress={() => void enablePush()} loading={pushBusy} />
          <Button label="Disable push" variant="secondary" onPress={() => void disablePush()} />
        </View>
      </Card>

      <SectionHeader title="Account" />
      <Card>
        <Text style={styles.prefHint}>Signed in as {user?.email}. Email changes are handled by an administrator for security.</Text>
        <Button
          label="Sign out"
          variant="danger"
          onPress={() => Alert.alert("Sign out", "Sign out of this device?", [{ text: "Cancel", style: "cancel" }, { text: "Sign out", style: "destructive", onPress: () => void signOut() }])}
          style={{ marginTop: 12 }}
        />
      </Card>

      <SectionHeader title="About" />
      <Card>
        <Text style={styles.prefLabel}>NIFES FUTMinna mobile</Text>
        <Text style={styles.prefHint}>The official member app for the fellowship at Gidan Kwano and Bosso.</Text>
        <DeveloperAttribution />
      </Card>
      <View style={{ height: 32 }} />
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 8, paddingBottom: 8 },
  back: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.pink },
  title: { marginTop: 2, fontSize: 32, fontWeight: "800", letterSpacing: -1.2, color: colors.ink },
  saved: { backgroundColor: colors.greenWash, borderRadius: 12, padding: 12, marginBottom: 12 },
  savedText: { color: colors.green, fontSize: 12, fontWeight: "700" },
  photoRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  photo: { width: 56, height: 56, borderRadius: 28 },
  photoEmpty: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.sand, alignItems: "center", justifyContent: "center" },
  photoEmptyText: { fontSize: 9, fontWeight: "800", color: colors.muted },
  photoTitle: { fontSize: 13, fontWeight: "800", color: colors.ink },
  photoHint: { marginTop: 2, fontSize: 10, lineHeight: 15, color: colors.muted },
  label: { fontSize: 12, fontWeight: "800", color: colors.inkSoft, marginBottom: 8 },
  levelRow: { flexDirection: "row", gap: 6, marginBottom: 14 },
  level: { flex: 1, minHeight: 42, borderRadius: 999, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  levelActive: { backgroundColor: colors.pink, borderColor: colors.pink },
  levelText: { fontSize: 11, fontWeight: "800", color: colors.inkSoft },
  levelTextActive: { color: colors.white },
  birthdayRow: { flexDirection: "row", gap: 10 },
  prefRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  prefLabel: { fontSize: 13, fontWeight: "800", color: colors.ink },
  prefHint: { marginTop: 2, fontSize: 10, lineHeight: 15, color: colors.muted },
  loading: { fontSize: 12, color: colors.muted },
  pushActions: { flexDirection: "row", gap: 8, marginTop: 12 },
  });
}

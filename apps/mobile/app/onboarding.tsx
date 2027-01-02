import { useState } from "react";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Field, InlineError } from "../src/components/ui";
import { useAuth } from "../src/auth/AuthProvider";
import { errorMessage, mediaUrl } from "../src/api/client";
import { radius, type ThemeColors } from "../src/theme";
import { useTheme, useThemedStyles } from "../src/theme-context";

const LEVELS = ["100", "200", "300", "400", "500"] as const;

export default function OnboardingScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { user, completeOnboarding, busy, signOut } = useAuth();
  const router = useRouter();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [gender, setGender] = useState<"MALE" | "FEMALE" | null>(user?.gender ?? null);
  const [campus, setCampus] = useState<"GK" | "BOSSO" | null>(user?.campusKey === "BOSSO" ? "BOSSO" : user?.campusKey === "GK" ? "GK" : null);
  const [level, setLevel] = useState(user?.academicLevel ?? "");
  const [department, setDepartment] = useState(user?.department ?? "");
  const [location, setLocation] = useState(user?.location ?? "");
  const [birthdayDay, setBirthdayDay] = useState(user?.birthdayDay?.toString() ?? "");
  const [birthdayMonth, setBirthdayMonth] = useState(user?.birthdayMonth?.toString() ?? "");
  const [photo, setPhoto] = useState<{ uri: string; base64: string; mimeType: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function choosePhoto() {
    setError(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Allow photo library access to choose a profile photo.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });
    const asset = result.assets?.[0];
    const base64 = asset?.base64;
    if (result.canceled || !asset || !base64) return;
    setPhoto({
      uri: asset.uri,
      base64,
      mimeType: asset.mimeType ?? "image/jpeg",
      name: asset.fileName ?? "profile.jpg",
    });
  }

  async function submit() {
    setError(null);
    if (!name.trim() || !phone.trim() || !department.trim() || !location.trim()) return setError("Complete all required profile fields.");
    if (!gender) return setError("Select your gender.");
    if (!campus) return setError("Select your campus.");
    if (!LEVELS.includes(level as (typeof LEVELS)[number])) return setError("Select your academic level.");
    const day = Number(birthdayDay);
    const month = Number(birthdayMonth);
    if (!Number.isInteger(day) || day < 1 || day > 31 || !Number.isInteger(month) || month < 1 || month > 12) {
      return setError("Enter a valid birthday (day 1–31, month 1–12).");
    }
    if (!photo && !user?.hasPhoto) return setError("Choose a profile photo to continue.");

    const result = await completeOnboarding({
      name: name.trim(),
      phone: phone.trim(),
      gender,
      campus,
      level,
      department: department.trim(),
      location: location.trim(),
      birthdayDay: day,
      birthdayMonth: month,
      ...(photo ? { photoBase64: photo.base64, photoMimeType: photo.mimeType, photoName: photo.name } : {}),
    });
    if (!result.ok) return setError(errorMessage({ error: result.code }));
    router.replace("/(tabs)");
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={styles.eyebrow}>Complete your profile</Text>
          <Text style={styles.title}>Tell us about you.</Text>
          <Text style={styles.intro}>This helps your campus, unit and family leaders know you. Your contact details are never shown publicly.</Text>
          <InlineError message={error} />

          <Pressable onPress={() => void choosePhoto()} style={styles.photoRow}>
            {photo?.uri || (user?.hasPhoto && user.photoUrl) ? (
              <Image source={{ uri: photo?.uri ?? mediaUrl(user?.photoUrl) ?? undefined }} style={styles.photo} contentFit="cover" />
            ) : (
              <View style={styles.photoEmpty}><Text style={styles.photoEmptyText}>Add photo</Text></View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.photoTitle}>{photo ? "Change photo" : "Profile photo"}</Text>
              <Text style={styles.photoHint}>A clear face photo. JPEG, PNG or WebP; we compress it before upload.</Text>
            </View>
          </Pressable>

          <Field label="Full name" value={name} onChangeText={setName} autoCapitalize="words" />
          <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" textContentType="telephoneNumber" placeholder="e.g. 0803 000 0000" />
          <Field label="Department" value={department} onChangeText={setDepartment} autoCapitalize="words" placeholder="e.g. Computer Science" />
          <Field label="Location" value={location} onChangeText={setLocation} autoCapitalize="sentences" placeholder="Hostel, area or town" />

          <Text style={styles.label}>Gender</Text>
          <View style={styles.choiceRow}>
            {(["MALE", "FEMALE"] as const).map((option) => (
              <Pressable key={option} onPress={() => setGender(option)} style={[styles.choice, gender === option ? styles.choiceActive : null]}>
                <Text style={[styles.choiceText, gender === option ? styles.choiceTextActive : null]}>{option === "MALE" ? "Brother" : "Sister"}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Campus</Text>
          <View style={styles.choiceRow}>
            {(["GK", "BOSSO"] as const).map((option) => (
              <Pressable key={option} onPress={() => setCampus(option)} style={[styles.choice, campus === option ? styles.choiceActive : null]}>
                <Text style={[styles.choiceText, campus === option ? styles.choiceTextActive : null]}>{option === "GK" ? "GK Campus" : "Bosso Campus"}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Academic level</Text>
          <View style={styles.levelRow}>
            {LEVELS.map((option) => (
              <Pressable key={option} onPress={() => setLevel(option)} style={[styles.level, level === option ? styles.levelActive : null]}>
                <Text style={[styles.levelText, level === option ? styles.levelTextActive : null]}>{option}L</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Birthday</Text>
          <View style={styles.birthdayRow}>
            <View style={{ flex: 1 }}><Field label="Day" value={birthdayDay} onChangeText={(value) => setBirthdayDay(value.replace(/\D/g, "").slice(0, 2))} keyboardType="number-pad" placeholder="DD" style={styles.birthdayInput} /></View>
            <View style={{ flex: 1 }}><Field label="Month" value={birthdayMonth} onChangeText={(value) => setBirthdayMonth(value.replace(/\D/g, "").slice(0, 2))} keyboardType="number-pad" placeholder="MM" style={styles.birthdayInput} /></View>
          </View>

          <Button label="Save and continue" onPress={() => void submit()} loading={busy} style={{ marginTop: 8 }} />
          <Pressable onPress={() => void signOut()} style={styles.signOut}><Text style={styles.signOutText}>Use a different account</Text></Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 24, paddingBottom: 60 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase", color: colors.pink },
  title: { marginTop: 6, fontSize: 38, lineHeight: 42, fontWeight: "800", letterSpacing: -1.6, color: colors.ink },
  intro: { marginTop: 10, marginBottom: 22, fontSize: 13, lineHeight: 21, color: colors.muted },
  photoRow: { flexDirection: "row", gap: 14, alignItems: "center", backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 18 },
  photo: { width: 64, height: 64, borderRadius: 32 },
  photoEmpty: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.sand, alignItems: "center", justifyContent: "center" },
  photoEmptyText: { fontSize: 10, fontWeight: "800", color: colors.muted },
  photoTitle: { fontSize: 14, fontWeight: "800", color: colors.ink },
  photoHint: { marginTop: 3, fontSize: 11, lineHeight: 16, color: colors.muted },
  label: { fontSize: 12, fontWeight: "800", color: colors.inkSoft, marginBottom: 8, marginTop: 4 },
  choiceRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  choice: { flex: 1, minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: "#11101633", backgroundColor: colors.white, alignItems: "center", justifyContent: "center" },
  choiceActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  choiceText: { fontSize: 12, fontWeight: "800", color: colors.inkSoft },
  choiceTextActive: { color: colors.white },
  levelRow: { flexDirection: "row", gap: 6, marginBottom: 16 },
  level: { flex: 1, minHeight: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: "#11101633", backgroundColor: colors.white, alignItems: "center", justifyContent: "center" },
  levelActive: { backgroundColor: colors.pink, borderColor: colors.pink },
  levelText: { fontSize: 11, fontWeight: "800", color: colors.inkSoft },
  levelTextActive: { color: colors.white },
  birthdayRow: { flexDirection: "row", gap: 10 },
  birthdayInput: { fontSize: 18, textAlign: "center" },
  signOut: { marginTop: 20, alignItems: "center" },
  signOutText: { color: colors.muted, fontSize: 12, fontWeight: "700", textDecorationLine: "underline" },
  });
}

import { Image } from "expo-image";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type RefreshControlProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { radius, spacing, type ThemeColors } from "../theme";
import { useTheme, useThemedStyles } from "../theme-context";
import { mediaUrl } from "../api/client";

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.paper },
    flex: { flex: 1 },
    pageContent: { paddingHorizontal: spacing.lg, paddingBottom: 120, paddingTop: spacing.sm },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, paddingVertical: spacing.md },
    headerText: { flex: 1 },
    eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.6, textTransform: "uppercase", color: colors.pink },
    headerTitle: { marginTop: 2, fontSize: 27, fontWeight: "800", letterSpacing: -0.9, color: colors.ink },
    card: { backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: spacing.lg },
    sectionHeader: { marginTop: spacing.xl, marginBottom: spacing.md, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    sectionTitle: { fontSize: 17, fontWeight: "800", letterSpacing: -0.35, color: colors.ink },
    button: { minHeight: 46, borderRadius: radius.md, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    buttonPressed: { opacity: 0.82 },
    buttonDisabled: { opacity: 0.55 },
    buttonLabel: { fontSize: 13, fontWeight: "800", letterSpacing: 0.15 },
    field: { gap: 6, marginBottom: spacing.md },
    fieldLabel: { fontSize: 12, fontWeight: "800", color: colors.inkSoft, letterSpacing: 0.1 },
    input: { minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.input, paddingHorizontal: 13, paddingVertical: 11, fontSize: 15, color: colors.ink },
    inputMultiline: { minHeight: 96, textAlignVertical: "top" },
    inputError: { borderColor: colors.red },
    fieldHint: { fontSize: 11, lineHeight: 16, color: colors.muted },
    fieldError: { fontSize: 11, color: colors.red },
    errorBox: { backgroundColor: colors.redWash, borderRadius: radius.md, padding: 12, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.red },
    errorText: { color: colors.red, fontSize: 12, lineHeight: 18, fontWeight: "600" },
    badge: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 4 },
    badgeText: { fontSize: 9, fontWeight: "800", letterSpacing: 0.7, textTransform: "uppercase" },
    avatar: { backgroundColor: colors.sand, alignItems: "center", justifyContent: "center", overflow: "hidden" },
    avatarText: { fontWeight: "800", color: colors.ink },
    stat: { flex: 1, borderRadius: radius.md, borderWidth: 1, padding: 12, minHeight: 72, justifyContent: "center" },
    statValue: { fontSize: 21, fontWeight: "800", letterSpacing: -0.7, color: colors.ink },
    statLabel: { marginTop: 2, fontSize: 9, fontWeight: "700", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.5 },
    empty: { borderRadius: radius.lg, borderWidth: 1, borderStyle: "dashed", borderColor: colors.line, padding: spacing.xl, alignItems: "center", backgroundColor: colors.white },
    emptyTitle: { fontSize: 15, fontWeight: "800", color: colors.ink },
    emptyBody: { marginTop: 4, fontSize: 12, lineHeight: 18, color: colors.muted, textAlign: "center" },
    segmented: { flexDirection: "row", backgroundColor: colors.sand, borderRadius: radius.md, padding: 4, gap: 4 },
    segment: { flex: 1, minHeight: 36, borderRadius: radius.sm, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
    segmentActive: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
    segmentLabel: { fontSize: 11, fontWeight: "800", color: colors.muted },
    segmentLabelActive: { color: colors.brand },
    loadingScreen: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper, gap: 12 },
    loadingText: { fontSize: 12, fontWeight: "700", color: colors.muted },
    row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    divider: { height: 1, backgroundColor: colors.line, marginVertical: spacing.md },
    muted: { fontSize: 12, lineHeight: 18, color: colors.muted },
  });
}

function createButtonStyles(colors: ThemeColors) {
  return {
    button: StyleSheet.create({
      primary: { backgroundColor: colors.brand },
      secondary: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
      ghost: { backgroundColor: "transparent" },
      danger: { backgroundColor: colors.red },
      light: { backgroundColor: colors.white },
    }),
    label: StyleSheet.create({
      primary: { color: colors.onBrand },
      secondary: { color: colors.ink },
      ghost: { color: colors.ink },
      danger: { color: colors.onBrand },
      light: { color: colors.ink },
    }),
  };
}

function createBadgeStyles(colors: ThemeColors) {
  return {
    tone: StyleSheet.create({
      neutral: { backgroundColor: colors.sand },
      pink: { backgroundColor: colors.pinkWash },
      green: { backgroundColor: colors.greenWash },
      amber: { backgroundColor: colors.amberWash },
      red: { backgroundColor: colors.redWash },
      dark: { backgroundColor: colors.hero },
    }),
    text: StyleSheet.create({
      neutral: { color: colors.inkSoft },
      pink: { color: colors.pink },
      green: { color: colors.green },
      amber: { color: colors.amber },
      red: { color: colors.red },
      dark: { color: colors.heroText },
    }),
  };
}

function createStatStyles(colors: ThemeColors) {
  return StyleSheet.create({
    neutral: { backgroundColor: colors.white, borderColor: colors.line },
    pink: { backgroundColor: colors.pinkWash, borderColor: colors.pinkWash },
    green: { backgroundColor: colors.greenWash, borderColor: colors.greenWash },
    amber: { backgroundColor: colors.amberWash, borderColor: colors.amberWash },
  });
}

export function Page({
  children,
  scroll = true,
  refreshControl,
  contentContainerStyle,
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useThemedStyles(createStyles);
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[styles.pageContent, contentContainerStyle]}
      refreshControl={refreshControl}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.pageContent, styles.flex, contentContainerStyle]}>{children}</View>
  );
  return (
    <SafeAreaView edges={["top"]} style={[styles.safe, style]}>
      {body}
    </SafeAreaView>
  );
}

export function AppHeader({
  eyebrow,
  title,
  right,
}: {
  eyebrow?: string;
  title: string;
  right?: ReactNode;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.header}>
      <View style={styles.headerText}>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <Text style={styles.headerTitle}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useThemedStyles(createStyles);
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action}
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "light";
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const buttonStyles = useThemedStyles(createButtonStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      onPress={onPress ?? (() => undefined)}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        buttonStyles.button[variant],
        pressed && !disabled ? styles.buttonPressed : null,
        (disabled || loading) ? styles.buttonDisabled : null,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={variant === "primary" || variant === "danger" ? colors.onBrand : colors.ink} /> : null}
      <Text style={[styles.buttonLabel, buttonStyles.label[variant]]}>{loading ? "Please wait…" : label}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  error,
  ...props
}: TextInputProps & { label: string; hint?: string; error?: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.placeholder}
        {...props}
        style={[styles.input, props.multiline ? styles.inputMultiline : null, error ? styles.inputError : null, props.style]}
      />
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export function InlineError({ message }: { message?: string | null }) {
  const styles = useThemedStyles(createStyles);
  if (!message) return null;
  return (
    <View style={styles.errorBox}>
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

export function Badge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "neutral" | "pink" | "green" | "amber" | "red" | "dark";
}) {
  const styles = useThemedStyles(createStyles);
  const badgeStyles = useThemedStyles(createBadgeStyles);
  return (
    <View style={[styles.badge, badgeStyles.tone[tone]]}>
      <Text style={[styles.badgeText, badgeStyles.text[tone]]}>{label}</Text>
    </View>
  );
}

export function Avatar({ uri, name, size = 44 }: { uri?: string | null; name: string; size?: number }) {
  const styles = useThemedStyles(createStyles);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      {uri ? (
        <Image source={{ uri: mediaUrl(uri) ?? undefined }} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" transition={150} />
      ) : (
        <Text style={[styles.avatarText, { fontSize: size * 0.34 }]}>{initials || "N"}</Text>
      )}
    </View>
  );
}

export function Stat({ label, value, tone = "neutral" }: { label: string; value: string | number; tone?: "neutral" | "pink" | "green" | "amber" }) {
  const styles = useThemedStyles(createStyles);
  const statStyles = useThemedStyles(createStatStyles);
  return (
    <View style={[styles.stat, statStyles[tone]]}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {action ? <View style={{ marginTop: 12 }}>{action}</View> : null}
    </View>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.segmented}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, active ? styles.segmentActive : null]}
          >
            <Text style={[styles.segmentLabel, active ? styles.segmentLabelActive : null]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function LoadingScreen({ label = "Loading your fellowship…" }: { label?: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.loadingScreen}>
      <ActivityIndicator size="large" color={colors.brand} />
      <Text style={styles.loadingText}>{label}</Text>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useThemedStyles(createStyles);
  return <View style={[styles.row, style]}>{children}</View>;
}

export function Divider() {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.divider} />;
}

export function Muted({ children }: { children: ReactNode }) {
  const styles = useThemedStyles(createStyles);
  return <Text style={styles.muted}>{children}</Text>;
}

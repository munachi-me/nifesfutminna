import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../auth/AuthProvider";
import { availablePortals, type PortalKey } from "../portal";
import { radius, type ThemeColors } from "../theme";
import { useTheme, useThemedStyles } from "../theme-context";

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { gap: 8 },
    option: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, borderRadius: radius.md, padding: 12 },
    optionActive: { borderColor: colors.brand, backgroundColor: colors.brandSoft },
    icon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: colors.sand },
    iconActive: { backgroundColor: colors.brand },
    body: { flex: 1 },
    label: { fontSize: 13, fontWeight: "800", color: colors.ink },
    detail: { marginTop: 2, fontSize: 10, lineHeight: 15, color: colors.muted },
    activeLabel: { color: colors.brand },
    check: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: colors.brand },
  });
}

export function PortalSwitcher({ current }: { current: PortalKey }) {
  const { user } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const portals = availablePortals(user);

  return (
    <View style={styles.wrap}>
      {portals.map((portal) => {
        const active = portal.key === current;
        return (
          <Pressable
            key={portal.key}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (portal.key === current) return;
              router.push(portal.key === "admin" ? "/admin" : "/(tabs)");
            }}
            style={[styles.option, active ? styles.optionActive : null]}
          >
            <View style={[styles.icon, active ? styles.iconActive : null]}>
              <Ionicons
                name={portal.key === "admin" ? "shield-checkmark-outline" : "person-outline"}
                size={18}
                color={active ? colors.onBrand : colors.brand}
              />
            </View>
            <View style={styles.body}>
              <Text style={[styles.label, active ? styles.activeLabel : null]}>{portal.label}</Text>
              <Text style={styles.detail} numberOfLines={2}>{portal.detail}</Text>
            </View>
            {active ? <View style={styles.check}><Ionicons name="checkmark" size={14} color={colors.onBrand} /></View> : <Ionicons name="chevron-forward" size={16} color={colors.muted} />}
          </Pressable>
        );
      })}
    </View>
  );
}

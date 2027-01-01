import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { apiFetch } from "../api/client";

const PUSH_TOKEN_KEY = "nifes.mobile.pushToken";

export async function configureNotifications() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "NIFES updates",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#c2186f",
    });
  }
}

export async function registerPushDevice(authToken: string): Promise<{ ok: boolean; reason?: string }> {
  if (!Device.isDevice) return { ok: false, reason: "SIMULATOR" };
  const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId;
  if (!projectId) return { ok: false, reason: "EAS_PROJECT_ID_MISSING" };

  const existing = await Notifications.getPermissionsAsync();
  let status = existing.status;
  if (status !== "granted") {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }
  if (status !== "granted") return { ok: false, reason: "PERMISSION_DENIED" };

  await configureNotifications();
  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  const result = await apiFetch<{ device?: { id: string } }>("/devices", {
    method: "POST",
    token: authToken,
    body: {
      kind: "EXPO",
      platform: Platform.OS === "ios" ? "IOS" : "ANDROID",
      token: token.data,
      deviceName: Device.modelName ?? "Mobile device",
      appVersion: Constants.expoConfig?.version ?? "1.0.0",
    },
  });
  if (!result.ok) return { ok: false, reason: "REGISTER_FAILED" };

  const previous = await SecureStore.getItemAsync(PUSH_TOKEN_KEY);
  if (previous && previous !== token.data) {
    await apiFetch("/devices", { method: "DELETE", token: authToken, body: { token: previous } }).catch(() => undefined);
  }
  await SecureStore.setItemAsync(PUSH_TOKEN_KEY, token.data);
  return { ok: true };
}

export async function unregisterPushDevice(authToken: string) {
  const token = await SecureStore.getItemAsync(PUSH_TOKEN_KEY);
  if (!token) return;
  await apiFetch("/devices", { method: "DELETE", token: authToken, body: { token } }).catch(() => undefined);
  await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
}

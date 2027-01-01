import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useAuth } from "../auth/AuthProvider";
import { registerPushDevice } from "./push";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

function routeForNotification(url: string | undefined) {
  if (!url) return "/(tabs)/notifications" as const;
  try {
    const parsed = new URL(url, "https://nifesfutminna.com.ng");
    if (parsed.pathname === "/dashboard") return "/(tabs)" as const;
    if (parsed.pathname === "/birthdays") return "/(tabs)/birthdays" as const;
    if (parsed.pathname === "/settings") return "/settings" as const;
    if (parsed.pathname === "/attendance") return "/attendance" as const;
    if (parsed.pathname === "/notifications") return "/(tabs)/notifications" as const;
  } catch {
    return "/(tabs)/notifications" as const;
  }
  return "/(tabs)/notifications" as const;
}

export function PushProvider({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!token || !user) return;
    registerPushDevice(token).catch(() => undefined);
  }, [token, user]);

  useEffect(() => {
    const received = Notifications.addNotificationReceivedListener(() => undefined);
    const response = Notifications.addNotificationResponseReceivedListener((event) => {
      const data = event.notification.request.content.data as { url?: string; token?: string };
      if (data.url?.startsWith("/attendance") && data.token) {
        router.push({ pathname: "/attendance", params: { token: data.token } });
        return;
      }
      router.push(routeForNotification(data.url));
    });
    return () => {
      received.remove();
      response.remove();
    };
  }, [router]);

  return <>{children}</>;
}

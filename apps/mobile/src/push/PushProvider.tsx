import { useCallback, useEffect, useRef } from "react";
import * as Notifications from "expo-notifications";
import { useRouter, type Href } from "expo-router";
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

const NOTIFICATION_FALLBACK: Href = "/(tabs)/notifications";

function lastPathSegment(path: string) {
  return path.split("/").filter(Boolean).pop();
}

function routeForNotification(url: string | undefined): Href {
  if (!url) return NOTIFICATION_FALLBACK;
  try {
    const path = new URL(url, "https://nifesfutminna.com.ng").pathname;
    if (path === "/dashboard") return "/(tabs)";
    if (path === "/dashboard/birthdays" || path === "/birthdays") return "/(tabs)/birthdays";
    if (path === "/dashboard/birthday-notes" || path === "/birthday-notes" || path === "/notes") return "/notes";
    if (path.startsWith("/dashboard/birthday-notes/")) {
      const noteId = lastPathSegment(path);
      if (noteId) return { pathname: "/note/[noteId]", params: { noteId } };
    }
    if (path.startsWith("/announcements")) return "/announcements";
    if (path.startsWith("/programs")) return "/programs";
    if (path.startsWith("/directory")) return "/directory";
    if (path.startsWith("/member/")) {
      const memberId = lastPathSegment(path);
      if (memberId) return { pathname: "/member/[memberId]", params: { memberId } };
    }
    if (path === "/profile") return "/(tabs)/profile";
    if (path === "/community" || path === "/families" || path === "/units") return "/(tabs)/community";
    if (path === "/settings") return "/settings";
    if (path === "/attendance") return "/attendance";
    if (path === "/notifications") return "/(tabs)/notifications";
    if (path.startsWith("/admin")) return "/admin";
  } catch {
    return NOTIFICATION_FALLBACK;
  }
  return NOTIFICATION_FALLBACK;
}

export function PushProvider({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuth();
  const router = useRouter();
  const userId = user?.id;
  const handledResponseId = useRef<string | null>(null);

  const openNotification = useCallback(
    (response: Notifications.NotificationResponse) => {
      const responseId = response.notification.request.identifier;
      if (handledResponseId.current === responseId) return;
      handledResponseId.current = responseId;

      const data = response.notification.request.content.data as { url?: string; token?: string };
      if (data.url?.startsWith("/attendance") && data.token) {
        router.push({ pathname: "/attendance", params: { token: data.token } });
        return;
      }
      router.push(routeForNotification(data.url));
    },
    [router],
  );

  useEffect(() => {
    if (!token || !userId) return;
    registerPushDevice(token).catch(() => undefined);
  }, [token, userId]);

  useEffect(() => {
    if (!token || !userId) return;
    const subscription = Notifications.addPushTokenListener(() => {
      registerPushDevice(token).catch(() => undefined);
    });
    return () => subscription.remove();
  }, [token, userId]);

  useEffect(() => {
    const received = Notifications.addNotificationReceivedListener(() => undefined);
    const response = Notifications.addNotificationResponseReceivedListener(openNotification);
    return () => {
      received.remove();
      response.remove();
    };
  }, [openNotification]);

  useEffect(() => {
    let active = true;
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (active && response) openNotification(response);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [openNotification]);

  return <>{children}</>;
}

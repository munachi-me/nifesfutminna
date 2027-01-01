const EXPO_PUSH_TOKEN = /^Expo(?:nent)?PushToken\[[A-Za-z0-9_-]+\]$/;

/** Expo issues either the legacy ExponentPushToken or the current ExpoPushToken form. */
export function isExpoPushToken(value: string) {
  return EXPO_PUSH_TOKEN.test(value);
}

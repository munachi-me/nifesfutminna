import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "NIFES FUTMinna",
  slug: "nifes-futminna",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  scheme: "nifesfutminna",
  userInterfaceStyle: "light",
  ios: {
    supportsTablet: true,
    bundleIdentifier: "ng.nifesfutminna.app",
    infoPlist: {
      NSCameraUsageDescription: "Take a profile photo for your NIFES member profile.",
      NSPhotoLibraryUsageDescription: "Choose a profile photo for your NIFES member profile.",
    },
  },
  android: {
    package: "ng.nifesfutminna.app",
    adaptiveIcon: {
      backgroundColor: "#17162e",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
    permissions: ["POST_NOTIFICATIONS"],
  },
  web: {
    favicon: "./assets/favicon.png",
    bundler: "metro",
  },
  plugins: [
    "expo-router",
    "expo-secure-store",
    "expo-splash-screen",
    "expo-image",
    "expo-web-browser",
    [
      "expo-image-picker",
      {
        photosPermission: "Choose a profile photo for your NIFES member profile.",
      },
    ],
    [
      "expo-camera",
      {
        cameraPermission: "Scan the NIFES event QR code to check in.",
      },
    ],
    [
      "expo-notifications",
      {
        icon: "./assets/icon.png",
        color: "#c2186f",
      },
    ],
  ],
  extra: {
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? "https://nifesfutminna.vercel.app",
    eas: {
      projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? "",
    },
  },
};

export default config;

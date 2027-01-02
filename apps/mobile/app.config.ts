import type { ExpoConfig } from "expo/config";

type AppVariant = "development" | "preview" | "production";

const variant: AppVariant =
  process.env.APP_VARIANT === "development" || process.env.APP_VARIANT === "preview"
    ? process.env.APP_VARIANT
    : "production";
const suffix = variant === "production" ? "" : `.${variant}`;
const appName = variant === "production" ? "NIFES FUTMinna" : `NIFES FUTMinna ${variant === "development" ? "Dev" : "Preview"}`;
const appScheme = variant === "production" ? "nifesfutminna" : `nifesfutminna-${variant}`;

const config: ExpoConfig = {
  name: appName,
  slug: "nifes-futminna",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  scheme: appScheme,
  userInterfaceStyle: "automatic",
  ios: {
    supportsTablet: true,
    bundleIdentifier: `ng.nifesfutminna.app${suffix}`,
    infoPlist: {
      NSCameraUsageDescription: "Take a profile photo for your NIFES member profile.",
      NSPhotoLibraryUsageDescription: "Choose a profile photo for your NIFES member profile.",
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: `ng.nifesfutminna.app${suffix}`,
    adaptiveIcon: {
      backgroundColor: "#f7f8fa",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
    permissions: ["POST_NOTIFICATIONS"],
    blockedPermissions: ["android.permission.RECORD_AUDIO"],
  },
  web: {
    favicon: "./assets/favicon.png",
    bundler: "metro",
  },
  plugins: [
    "expo-router",
    "expo-secure-store",
    [
      "expo-splash-screen",
      {
        image: "./assets/splash-icon.png",
        imageWidth: 220,
        resizeMode: "contain",
        backgroundColor: "#f7f8fa",
        dark: {
          image: "./assets/splash-icon.png",
          backgroundColor: "#0b0f17",
        },
      },
    ],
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
        recordAudioAndroid: false,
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
    variant,
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? "https://nifesfutminna.com.ng",
    eas: {
      projectId:
        process.env.EXPO_PUBLIC_EAS_PROJECT_ID ??
        "decd5e90-65ec-4097-ba25-72dadb812048",
    },
  },
};

export default config;

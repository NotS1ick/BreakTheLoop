import { GluestackUIProvider } from "@/components/ui/gluestack-ui-provider";
import "@/global.css";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { DefaultTheme, ThemeProvider } from "@react-navigation/native";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { AppState } from "react-native";
import { Stack } from "expo-router";
import { FirebaseAuthService } from "@/services/FirebaseAuthService";
import { useAuthStore } from "@/store/useAuthStore";
import { useCalendarStore } from "@/store/useCalendarStore";
import { useAppBlockerStore } from "@/store/useAppBlockerStore";
import { router } from "expo-router";
import BackgroundSyncService from "@/tasks/CalendarSync";

export { ErrorBoundary } from "expo-router";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Ndot: require("../assets/fonts/ndot-47-inspired-by-nothing.otf"),
    ...FontAwesome.font,
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);
  return <RootLayoutNav />;
}

function RootLayoutNav() {
  const clearUserData = useAuthStore((state) => state.clearUserData);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  useEffect(() => {
    const checkSession = async () => {
      const isValid = await FirebaseAuthService.checkSession();

      if (!isAuthenticated) {
        clearUserData();
        router.replace("/login");
      }

      if (!isValid && isAuthenticated) {
        console.log(
          "Session invalid, clearing user data and redirecting to login",
        );
        clearUserData();
        router.replace("/login");
      }
    };

    checkSession();

    const intervalId = setInterval(checkSession, 60000);

    return () => clearInterval(intervalId);
  }, [isAuthenticated, clearUserData]);

  useEffect(() => {
    console.log("[Layout] isAuthenticated changed:", isAuthenticated);

    if (isAuthenticated) {
      console.log("[Layout] User authenticated - starting background service");

      const currentYear = new Date().getFullYear();
      useCalendarStore.getState().loadEventsForYear(currentYear, true);

      setTimeout(() => {
        BackgroundSyncService.start();
      }, 1000);
    } else {
      console.log(
        "[Layout] User not authenticated - stopping background service",
      );
      BackgroundSyncService.stop();
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const initAppBlocker = async () => {
      await useAppBlockerStore.getState().requestNotificationPermission();

      await useAppBlockerStore.getState().checkPermissions();
      const hasPermission = useAppBlockerStore.getState().hasPermission;
      if (!hasPermission) {
        useAppBlockerStore.getState().requestPermissions();
      }
    };
    initAppBlocker();

    const subscription = AppState.addEventListener("change", (nextAppState) => {
      if (nextAppState === "active") {
        console.log("App resumed, refreshing permissions and calendar...");
        useAppBlockerStore.getState().checkPermissions();

        const currentYear = new Date().getFullYear();
        useCalendarStore.getState().syncFromCache(currentYear);
        useCalendarStore.getState().loadEventsForYear(currentYear, true);

        console.log("[Layout] Checking background service status...");
        const isRunning = BackgroundSyncService.isRunning();
        console.log("[Layout] Background service running:", isRunning);
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  return (
    <GluestackUIProvider mode="light">
      <ThemeProvider value={DefaultTheme}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="settings"
            options={{
              headerShown: true,
              title: "Settings",
              headerStyle: { backgroundColor: "#2C2C2C" },
              headerTintColor: "white",
              headerTitleStyle: { fontFamily: "Ndot", fontSize: 20 },
              headerShadowVisible: false,
            }}
          />
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="+not-found" options={{ title: "Oops!" }} />
        </Stack>
      </ThemeProvider>
    </GluestackUIProvider>
  );
}

import BackgroundService from "react-native-background-actions";
import {
  ToastAndroid,
  PermissionsAndroid,
  Platform,
  AppState,
  NativeModules,
} from "react-native";
import { useCalendarStore } from "../store/useCalendarStore";
import { FirebaseAuthService } from "../services/FirebaseAuthService";
import { DeviceEventEmitter } from "react-native";
import NativeCalendarSyncService from "../services/NativeCalendarSyncService";

const { NativeCalendarSync } = NativeModules;

class BackgroundSyncService {
  static isInitialized = false;
  static appStateSubscription = null;
  static useNativeService = true;

  static async start() {
    try {
      console.log("[BackgroundSync] Service Start Requested");

      if (Platform.OS === "android" && Platform.Version >= 33) {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          console.warn("[BackgroundSync] Notification permission denied!");
          return;
        }
      }

      try {
        const accessToken = await FirebaseAuthService.getAccessToken();
        if (accessToken) {
          await NativeCalendarSyncService.saveAccessToken(accessToken);
          console.log("[BackgroundSync] Access token synced to native storage");
        }
      } catch (tokenError) {
        console.warn(
          "[BackgroundSync] Could not save token to native:",
          tokenError
        );
      }

      if (this.useNativeService && NativeCalendarSync) {
        console.log("[BackgroundSync] Starting native sync service...");
        const started = await NativeCalendarSyncService.startNativeSync();

        if (started) {
          console.log(
            "[BackgroundSync] Native sync service started successfully!"
          );
          this.isInitialized = true;
          this.setupAppStateListener();
          this.setupNativeSyncListener();
          return;
        } else {
          console.warn(
            "[BackgroundSync] Native service failed, falling back to JS service"
          );
        }
      }

      await this.startJSService();
    } catch (e) {
      console.error("[BackgroundSync] Error starting service:", e);
    }
  }

  static async startJSService() {
    if (BackgroundService.isRunning()) {
      console.log("[BackgroundSync] JS Service was running, stopping first...");
      await BackgroundService.stop();
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    const options = {
      taskName: "CalendarSync",
      taskTitle: "Calendar Sync Active",
      taskDesc: "Keeping your calendar up to date",
      taskIcon: {
        name: "ic_launcher",
        type: "mipmap",
      },
      color: "#ff00ff",
      linkingURI: "BreakTheLoop://",
      parameters: {
        delay: 10000,
      },
      progressBar: {
        max: 100,
        value: 0,
        indeterminate: true,
      },
    };

    console.log("[BackgroundSync] Starting JS BackgroundService...");
    await BackgroundService.start(this.backgroundTask, options);

    this.isInitialized = true;
    this.setupAppStateListener();

    console.log("[BackgroundSync] JS BackgroundService started successfully!");
  }

  static setupNativeSyncListener() {
    NativeCalendarSyncService.addSyncCompleteListener(() => {
      console.log(
        "[BackgroundSync] Native sync completed, refreshing store..."
      );
      this.refreshFromNativeCache();
    });
  }

  static async refreshFromNativeCache() {
    try {
      const year = new Date().getFullYear();
      const cachedData = await NativeCalendarSyncService.getCachedEvents(year);

      if (cachedData && cachedData.items) {
        console.log(
          `[BackgroundSync] Got ${cachedData.items.length} events from native cache`
        );
        DeviceEventEmitter.emit("calendarSyncComplete");
      }
    } catch (error) {
      console.error(
        "[BackgroundSync] Error refreshing from native cache:",
        error
      );
    }
  }

  static setupAppStateListener() {
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
    }
    this.appStateSubscription = AppState.addEventListener(
      "change",
      async (nextAppState) => {
        if (nextAppState === "active") {
          console.log("[BackgroundSync] App came to foreground");

          try {
            const accessToken = await FirebaseAuthService.refreshToken();
            if (accessToken) {
              await NativeCalendarSyncService.saveAccessToken(accessToken);
              console.log("[BackgroundSync] Refreshed token synced to native");
            }
          } catch (error) {
            console.warn(
              "[BackgroundSync] Token refresh on foreground failed:",
              error
            );
          }

          if (this.useNativeService && NativeCalendarSync) {
            const isRunning = await NativeCalendarSyncService.isRunning();
            if (this.isInitialized && !isRunning) {
              console.log(
                "[BackgroundSync] Native service was stopped, restarting..."
              );
              await NativeCalendarSyncService.startNativeSync();
            }
          } else {
            if (this.isInitialized && !BackgroundService.isRunning()) {
              console.log(
                "[BackgroundSync] JS service was stopped, restarting..."
              );
              await this.startJSService();
            }
          }

          await this.refreshFromNativeCache();
        }
      }
    );
  }

  static backgroundTask = async (taskDataArguments) => {
    const { delay } = taskDataArguments;
    let iteration = 0;

    console.log("[BackgroundSync] JS Task loop initialized");

    await BackgroundService.updateNotification({
      taskDesc: `Keeping your calendar up to date`,
      progressBar: { max: 100, value: 0, indeterminate: true },
    });

    while (BackgroundService.isRunning()) {
      try {
        iteration++;

        try {
          const accessToken = await FirebaseAuthService.refreshToken();

          if (accessToken) {
            await NativeCalendarSyncService.saveAccessToken(accessToken);
          }
        } catch (tokenError) {
          console.warn("[BackgroundSync] Token refresh failed:", tokenError);
        }

        await useCalendarStore
          .getState()
          .loadEventsForYear(new Date().getFullYear(), true);

        DeviceEventEmitter.emit("calendarSyncComplete");
      } catch (syncError) {
        console.error("[BackgroundSync] Sync error:", syncError);
      }

      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    console.log("[BackgroundSync] JS Task loop ended");
  };

  static async stop() {
    try {
      console.log("[BackgroundSync] Stopping service...");

      this.isInitialized = false;

      if (this.appStateSubscription) {
        this.appStateSubscription.remove();
        this.appStateSubscription = null;
      }

      if (this.useNativeService && NativeCalendarSync) {
        await NativeCalendarSyncService.stopNativeSync();
        NativeCalendarSyncService.removeAllListeners();
      }

      if (BackgroundService.isRunning()) {
        await BackgroundService.stop();
      }

      console.log("[BackgroundSync] Service stopped successfully");
    } catch (error) {
      console.error("[BackgroundSync] Error stopping service:", error);
    }
  }

  static async isRunning() {
    if (this.useNativeService && NativeCalendarSync) {
      return await NativeCalendarSyncService.isRunning();
    }
    return BackgroundService.isRunning();
  }
}

export default BackgroundSyncService;

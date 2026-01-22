import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import AppBlockerService, {
  BlockedAppInfo,
  InstalledApp,
} from "@/services/AppBlockerService";
import { Alert, PermissionsAndroid, Platform } from "react-native";

interface AppBlockerState {
  cachedAppList: InstalledApp[];
  apps: BlockedAppInfo[];
  hasPermission: boolean;
  hasAccessibility: boolean;
  hasNotificationPermission: boolean;
  hasCalendarPermission: boolean;
  hasBatteryOptimization: boolean;
  loading: boolean;
  checkPermissions: () => Promise<void>;
  requestPermissions: () => Promise<void>;
  requestAccessibility: () => Promise<void>;
  requestNotificationPermission: () => Promise<void>;
  loadApps: (background?: boolean) => Promise<void>;
  toggleAppBlock: (app: BlockedAppInfo) => Promise<void>;
  toggleAppBlockDuringEvent: (app: BlockedAppInfo) => Promise<void>;
  blockingBufferMs: number;
  setBlockingBuffer: (ms: number) => void;
  isToggling: Record<string, boolean>;
  requestBatteryOptimizationDisable: () => Promise<void>;
  screenTimeGoalHours: number;
  setScreenTimeGoal: (hours: number) => void;
  lastAppFetch: number;
}

export const useAppBlockerStore = create<AppBlockerState>()(
  persist(
    (set, get) => ({
      cachedAppList: [],
      apps: [],
      hasPermission: false,
      hasAccessibility: false,
      hasNotificationPermission: false,
      hasCalendarPermission: false,
      hasBatteryOptimization: false,
      blockingBufferMs: 0,
      loading: true,
      isToggling: {},
      screenTimeGoalHours: 8,
      lastAppFetch: 0,

      checkPermissions: async () => {
        try {
          const [usageStats, accessibility, calendar, battery] =
            await Promise.all([
              AppBlockerService.hasUsageStatsPermission(),
              AppBlockerService.hasAccessibilityPermission(),
              AppBlockerService.hasCalendarPermission(),
              AppBlockerService.isBatteryOptimizationDisabled(),
            ]);

          let notificationPermission = true;
          if (Platform.OS === "android" && Platform.Version >= 33) {
            notificationPermission = await PermissionsAndroid.check(
              PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
            );
          }

          let calendarPermission = calendar;
          if (Platform.OS === "android" && !calendarPermission) {
            calendarPermission = await PermissionsAndroid.check(
              PermissionsAndroid.PERMISSIONS.READ_CALENDAR,
            );
          }

          set({
            hasPermission: usageStats,
            hasAccessibility: accessibility,
            hasNotificationPermission: notificationPermission,
            hasCalendarPermission: calendarPermission,
            hasBatteryOptimization: battery,
          });
          if (usageStats) {
            get().loadApps(true);
          } else {
            set({ loading: false });
          }
        } catch (error) {
          set({ loading: false });
        }
      },

      toggleAppBlock: async (app: BlockedAppInfo) => {
        const { isToggling } = get();
        if (isToggling[app.packageName]) return;

        set((state) => ({
          isToggling: { ...state.isToggling, [app.packageName]: true },
        }));

        const previousApps = [...get().apps];
        const newIsBlocked = !app.isBlocked;

        set((state) => ({
          apps: state.apps.map((a) => {
            if (a.packageName === app.packageName) {
              return { ...a, isBlocked: newIsBlocked };
            }
            return a;
          }),
        }));

        try {
          if (newIsBlocked) {
            await AppBlockerService.blockApp(app.packageName);
          } else {
            await AppBlockerService.unblockApp(app.packageName);
          }

          set((state) => ({
            cachedAppList: state.cachedAppList.map((a) =>
              a.packageName === app.packageName
                ? { ...a, isBlocked: newIsBlocked }
                : a,
            ),
            isToggling: { ...state.isToggling, [app.packageName]: false },
          }));

          setTimeout(() => {
            get().loadApps(true);
          }, 300);
        } catch (error) {
          Alert.alert("Error", "Failed to update app blocking status");
          set((state) => ({
            apps: previousApps,
            isToggling: { ...state.isToggling, [app.packageName]: false },
          }));
        }
      },

      toggleAppBlockDuringEvent: async (app: BlockedAppInfo) => {
        const { isToggling } = get();
        if (isToggling[app.packageName]) return;

        set((state) => ({
          isToggling: { ...state.isToggling, [app.packageName]: true },
        }));

        const previousApps = [...get().apps];
        const newIsBlockedDuringEvent = !app.isBlockedDuringEvent;

        set((state) => ({
          apps: state.apps.map((a) => {
            if (a.packageName === app.packageName) {
              return { ...a, isBlockedDuringEvent: newIsBlockedDuringEvent };
            }
            return a;
          }),
        }));

        try {
          if (newIsBlockedDuringEvent) {
            await AppBlockerService.blockAppDuringEvent(app.packageName);
          } else {
            await AppBlockerService.unblockAppDuringEvent(app.packageName);
          }

          set((state) => ({
            cachedAppList: state.cachedAppList.map((a) =>
              a.packageName === app.packageName
                ? { ...a, isBlockedDuringEvent: newIsBlockedDuringEvent }
                : a,
            ),
            isToggling: { ...state.isToggling, [app.packageName]: false },
          }));

          setTimeout(() => {
            get().loadApps(true);
          }, 300);
        } catch (error) {
          Alert.alert("Error", "Failed to update app blocking status");
          set((state) => ({
            apps: previousApps,
            isToggling: { ...state.isToggling, [app.packageName]: false },
          }));
        }
      },

      requestPermissions: async () => {
        if (Platform.OS === "android" && Platform.Version >= 33) {
          try {
            const result = await PermissionsAndroid.request(
              PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
            );
            set({
              hasNotificationPermission:
                result === PermissionsAndroid.RESULTS.GRANTED,
            });
          } catch (err) {}
        }

        if (Platform.OS === "android") {
          try {
            const result = await PermissionsAndroid.request(
              PermissionsAndroid.PERMISSIONS.READ_CALENDAR,
            );
            set({
              hasCalendarPermission:
                result === PermissionsAndroid.RESULTS.GRANTED,
            });
          } catch (err) {}
        }

        await AppBlockerService.requestUsageStatsPermission();
        setTimeout(() => get().checkPermissions(), 1000);
      },

      requestAccessibility: async () => {
        await AppBlockerService.requestAccessibilityPermission();
        setTimeout(() => get().checkPermissions(), 1000);
      },

      requestNotificationPermission: async () => {
        if (Platform.OS === "android" && Platform.Version >= 33) {
          try {
            const result = await PermissionsAndroid.request(
              PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
            );
            set({
              hasNotificationPermission:
                result === PermissionsAndroid.RESULTS.GRANTED,
            });
          } catch (err) {}
        }
      },

      loadApps: async (background = false) => {
        try {
          AppBlockerService.updateBlockedAppsNotification();

          const currentApps = get().apps;
          const isFirstLoad = currentApps.length === 0;

          if (!background || isFirstLoad) {
            set({ loading: true });
          }

          const cachedList = get().cachedAppList;

          if (cachedList.length > 0) {
            const blockedPackages = await AppBlockerService.getBlockedApps();
            const eventBlockedPackages =
              await AppBlockerService.getEventBlockedApps();

            const appsWithState: BlockedAppInfo[] = await Promise.all(
              cachedList.map(async (app) => {
                const isTogglingApp = get().isToggling[app.packageName];
                if (isTogglingApp) {
                  const currentApp = get().apps.find(
                    (a) => a.packageName === app.packageName,
                  );
                  if (currentApp) {
                    return currentApp;
                  }
                }

                const isBlocked = blockedPackages.includes(app.packageName);
                const isBlockedDuringEvent = eventBlockedPackages.includes(
                  app.packageName,
                );
                const todayUsage = await AppBlockerService.getTodayAppUsage(
                  app.packageName,
                );

                return {
                  ...app,
                  isBlocked,
                  isBlockedDuringEvent,
                  todayUsage,
                };
              }),
            );

            appsWithState.sort((a, b) => {
              if (a.isBlocked && !b.isBlocked) return -1;
              if (!a.isBlocked && b.isBlocked) return 1;
              return a.label.localeCompare(b.label);
            });

            set({ apps: appsWithState, loading: false });
          }

          const now = Date.now();
          const shouldFetch =
            !background ||
            now - get().lastAppFetch > 5 * 60 * 1000 || // 5 minutes cache
            get().cachedAppList.length === 0;

          if (!shouldFetch) {
            return;
          }

          const freshAppList = await AppBlockerService.getInstalledApps();
          const blockedPackages = await AppBlockerService.getBlockedApps();
          const eventBlockedPackages =
            await AppBlockerService.getEventBlockedApps();

          const appsData: BlockedAppInfo[] = await Promise.all(
            freshAppList.map(async (app) => {
              const isTogglingApp = get().isToggling[app.packageName];
              if (isTogglingApp) {
                const currentApp = get().apps.find(
                  (a) => a.packageName === app.packageName,
                );
                if (currentApp) {
                  return currentApp;
                }
              }

              const isBlocked = blockedPackages.includes(app.packageName);
              const isBlockedDuringEvent = eventBlockedPackages.includes(
                app.packageName,
              );
              const todayUsage = await AppBlockerService.getTodayAppUsage(
                app.packageName,
              );

              return {
                ...app,
                isBlocked,
                isBlockedDuringEvent,
                todayUsage,
              };
            }),
          );

          appsData.sort((a, b) => {
            if (a.isBlocked && !b.isBlocked) return -1;
            if (!a.isBlocked && b.isBlocked) return 1;
            return a.label.localeCompare(b.label);
          });

          set({
            cachedAppList: freshAppList,
            apps: appsData,
            loading: false,
            lastAppFetch: Date.now(),
          });
        } catch (error) {
          set({ loading: false });
        }
      },

      setBlockingBuffer: async (ms: number) => {
        set({ blockingBufferMs: ms });
        try {
          await AppBlockerService.setBlockingBuffer(ms);
        } catch (error) {}
      },

      requestBatteryOptimizationDisable: async () => {
        try {
          await AppBlockerService.requestBatteryOptimizationDisable();
        } catch (error) {}
      },

      setScreenTimeGoal: (hours: number) => {
        set({ screenTimeGoalHours: hours });
      },
    }),
    {
      name: "app-blocker-storage",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        cachedAppList: state.cachedAppList.map((app) => ({
          ...app,
          icon: undefined,
        })),
        hasPermission: state.hasPermission,
        hasAccessibility: state.hasAccessibility,
        hasNotificationPermission: state.hasNotificationPermission,
        hasCalendarPermission: state.hasCalendarPermission,
        blockingBufferMs: state.blockingBufferMs,
        screenTimeGoalHours: state.screenTimeGoalHours,
      }),
    },
  ),
);

import { NativeModules, NativeEventEmitter, Platform } from "react-native";

const { AppBlocker } = NativeModules;

export interface InstalledApp {
  packageName: string;
  label: string;
  icon?: string;
}

export interface AppUsageStats {
  packageName: string;
  label: string;
  totalTimeInForeground: number;
  lastTimeUsed: number;
  firstTimeStamp: number;
}

export interface BlockedAppInfo extends InstalledApp {
  isBlocked: boolean;
  isBlockedDuringEvent: boolean;
  todayUsage?: number;
}

class AppBlockerService {
  private eventEmitter: NativeEventEmitter | null = null;

  constructor() {
    if (Platform.OS === "android" && AppBlocker) {
      this.eventEmitter = new NativeEventEmitter(AppBlocker);
    }
  }

  async hasUsageStatsPermission(): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return false;
    }
    try {
      return await AppBlocker.hasUsageStatsPermission();
    } catch (error) {
      console.error("Error checking usage stats permission:", error);
      return false;
    }
  }

  async requestUsageStatsPermission(): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return false;
    }
    try {
      return await AppBlocker.requestUsageStatsPermission();
    } catch (error) {
      console.error("Error requesting usage stats permission:", error);
      return false;
    }
  }

  async hasAccessibilityPermission(): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return false;
    }
    try {
      return await AppBlocker.hasAccessibilityPermission();
    } catch (error) {
      console.error("Error checking accessibility permission:", error);
      return false;
    }
  }

  async requestAccessibilityPermission(): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return false;
    }
    try {
      return await AppBlocker.requestAccessibilityPermission();
    } catch (error) {
      console.error("Error requesting accessibility permission:", error);
      return false;
    }
  }

  async hasCalendarPermission(): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return false;
    }
    try {
      return await AppBlocker.hasCalendarPermission();
    } catch (error) {
      console.error("Error checking calendar permission:", error);
      return false;
    }
  }

  async requestCalendarPermission(): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return false;
    }
    try {
      return await AppBlocker.requestCalendarPermission();
    } catch (error) {
      console.error("Error requesting calendar permission:", error);
      return false;
    }
  }

  async getInstalledApps(): Promise<InstalledApp[]> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return [];
    }
    try {
      return await AppBlocker.getInstalledApps();
    } catch (error) {
      console.error("Error getting installed apps:", error);
      return [];
    }
  }

  async getAppUsageStats(
    startTime: number,
    endTime: number,
  ): Promise<AppUsageStats[]> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return [];
    }
    try {
      return await AppBlocker.getAppUsageStats(startTime, endTime);
    } catch (error) {
      console.error("Error getting app usage stats:", error);
      return [];
    }
  }

  async getTodayUsageStats(): Promise<AppUsageStats[]> {
    const now = new Date();
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0,
    );
    return this.getAppUsageStats(startOfDay.getTime(), now.getTime());
  }

  async blockApp(packageName: string): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return false;
    }
    try {
      return await AppBlocker.blockApp(packageName);
    } catch (error) {
      console.error("Error blocking app:", error);
      return false;
    }
  }

  async unblockApp(packageName: string): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return false;
    }
    try {
      return await AppBlocker.unblockApp(packageName);
    } catch (error) {
      console.error("Error unblocking app:", error);
      return false;
    }
  }

  async getBlockedApps(): Promise<string[]> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return [];
    }
    try {
      return await AppBlocker.getBlockedApps();
    } catch (error) {
      console.error("Error getting blocked apps:", error);
      return [];
    }
  }

  async isAppBlocked(packageName: string): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return false;
    }
    try {
      return await AppBlocker.isAppBlocked(packageName);
    } catch (error) {
      console.error("Error checking if app is blocked:", error);
      return false;
    }
  }

  async blockAppDuringEvent(packageName: string): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return false;
    }
    try {
      return await AppBlocker.blockAppDuringEvent(packageName);
    } catch (error) {
      console.error("Error blocking app during event:", error);
      return false;
    }
  }

  async unblockAppDuringEvent(packageName: string): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return false;
    }
    try {
      return await AppBlocker.unblockAppDuringEvent(packageName);
    } catch (error) {
      console.error("Error unblocking app during event:", error);
      return false;
    }
  }

  async getEventBlockedApps(): Promise<string[]> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return [];
    }
    try {
      return await AppBlocker.getEventBlockedApps();
    } catch (error) {
      console.error("Error getting event blocked apps:", error);
      return [];
    }
  }

  async updateBlockedAppsNotification(): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return false;
    }
    try {
      return await AppBlocker.updateBlockedAppsNotification();
    } catch (error) {
      console.error("Error updating notification:", error);
      return false;
    }
  }

  async getTodayAppUsage(packageName: string): Promise<number> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return 0;
    }
    try {
      return await AppBlocker.getTodayAppUsage(packageName);
    } catch (error) {
      console.error("Error getting today app usage:", error);
      return 0;
    }
  }

  async getAllAppsWithBlockingInfo(): Promise<BlockedAppInfo[]> {
    try {
      const [apps, blockedPackages, eventBlockedPackages] = await Promise.all([
        this.getInstalledApps(),
        this.getBlockedApps(),
        this.getEventBlockedApps(),
      ]);

      const appsWithInfo = await Promise.all(
        apps.map(async (app) => {
          const isBlocked = blockedPackages.includes(app.packageName);
          const isBlockedDuringEvent = eventBlockedPackages.includes(
            app.packageName,
          );
          const todayUsage = await this.getTodayAppUsage(app.packageName);

          return {
            ...app,
            isBlocked,
            isBlockedDuringEvent,
            todayUsage,
          } as BlockedAppInfo;
        }),
      );

      return appsWithInfo;
    } catch (error) {
      console.error("Error getting all apps with blocking info:", error);
      return [];
    }
  }

  onBlockedAppsChanged(callback: () => void): () => void {
    if (!this.eventEmitter) {
      return () => {};
    }

    const subscription = this.eventEmitter.addListener(
      "onBlockedAppsChanged",
      callback,
    );
    return () => subscription.remove();
  }

  formatTime(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      const remainingMinutes = minutes % 60;
      return `${hours}h ${remainingMinutes}m`;
    } else if (minutes > 0) {
      return `${minutes}m`;
    } else {
      return `${seconds}s`;
    }
  }

  async setBlockingBuffer(bufferMs: number): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return false;
    }
    try {
      return await AppBlocker.setBlockingBuffer(bufferMs);
    } catch (error) {
      return false;
    }
  }

  async getBlockingBuffer(): Promise<number> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return 0;
    }
    try {
      return await AppBlocker.getBlockingBuffer();
    } catch (error) {
      return 0;
    }
  }

  async requestBatteryOptimizationDisable(): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return false;
    }
    try {
      return await AppBlocker.requestBatteryOptimizationDisable();
    } catch (error) {
      console.error("Error requesting battery optimization disable:", error);
      return false;
    }
  }

  async isBatteryOptimizationDisabled(): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return true;
    }
    try {
      return await AppBlocker.isBatteryOptimizationDisabled();
    } catch (error) {
      console.error("Error checking battery optimization status:", error);
      return false;
    }
  }

  async setRoutines(routines: Routine[]): Promise<boolean> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return false;
    }
    try {
      const routinesJson = JSON.stringify(routines);
      return await AppBlocker.setRoutines(routinesJson);
    } catch (error) {
      console.error("Error setting routines:", error);
      return false;
    }
  }

  async getRoutines(): Promise<Routine[]> {
    if (Platform.OS !== "android" || !AppBlocker) {
      return [];
    }
    try {
      const routinesJson = await AppBlocker.getRoutines();
      return JSON.parse(routinesJson);
    } catch (error) {
      console.error("Error getting routines:", error);
      return [];
    }
  }
}

export interface Routine {
  id: string;
  name: string;
  enabled: boolean;
  startTime: string;
  endTime: string;
  daysOfWeek: number[];
  blockedApps: string[];
}

export default new AppBlockerService();

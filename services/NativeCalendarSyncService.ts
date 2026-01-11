import { NativeModules, NativeEventEmitter, Platform } from "react-native";

const { NativeCalendarSync } = NativeModules;

class NativeCalendarSyncService {
  private static eventEmitter: NativeEventEmitter | null = null;
  private static syncCompleteListeners: Set<() => void> = new Set();
  private static isListening = false;

  static initialize() {
    if (Platform.OS !== "android" || !NativeCalendarSync) {
      return;
    }

    if (!this.eventEmitter) {
      this.eventEmitter = new NativeEventEmitter(NativeCalendarSync);
    }

    if (!this.isListening) {
      this.eventEmitter.addListener("nativeCalendarSyncComplete", (event) => {
        this.syncCompleteListeners.forEach((listener) => {
          try {
            listener();
          } catch (e) {}
        });
      });
      this.isListening = true;
    }
  }

  static async startNativeSync(): Promise<boolean> {
    if (Platform.OS !== "android" || !NativeCalendarSync) {
      return false;
    }

    try {
      await NativeCalendarSync.startNativeSync();
      return true;
    } catch (error) {
      return false;
    }
  }

  static async stopNativeSync(): Promise<boolean> {
    if (Platform.OS !== "android" || !NativeCalendarSync) {
      return false;
    }

    try {
      await NativeCalendarSync.stopNativeSync();
      return true;
    } catch (error) {
      return false;
    }
  }

  static async isRunning(): Promise<boolean> {
    if (Platform.OS !== "android" || !NativeCalendarSync) {
      return false;
    }

    try {
      return await NativeCalendarSync.isNativeSyncRunning();
    } catch (error) {
      return false;
    }
  }

  static async saveAccessToken(token: string): Promise<boolean> {
    if (Platform.OS !== "android" || !NativeCalendarSync) {
      return false;
    }

    try {
      await NativeCalendarSync.saveAccessToken(token);
      return true;
    } catch (error) {
      return false;
    }
  }

  static async getCachedEvents(year: number): Promise<any | null> {
    if (Platform.OS !== "android" || !NativeCalendarSync) {
      return null;
    }

    try {
      const cached = await NativeCalendarSync.getCachedEventsForYear(year);
      if (cached) {
        return JSON.parse(cached);
      }
      return null;
    } catch (error) {
      return null;
    }
  }

  static async saveEventsToCache(year: number, events: any): Promise<boolean> {
    if (Platform.OS !== "android" || !NativeCalendarSync) {
      return false;
    }

    try {
      const eventsJson = JSON.stringify(events);
      await NativeCalendarSync.saveEventsToCache(year, eventsJson);
      return true;
    } catch (error) {
      return false;
    }
  }

  static async syncNow(year: number): Promise<any | null> {
    if (Platform.OS !== "android" || !NativeCalendarSync) {
      return null;
    }

    try {
      const result = await NativeCalendarSync.syncCalendarForYear(year);
      return result ? JSON.parse(result) : null;
    } catch (error) {
      return null;
    }
  }

  static addSyncCompleteListener(listener: () => void): () => void {
    this.initialize();
    this.syncCompleteListeners.add(listener);

    return () => {
      this.syncCompleteListeners.delete(listener);
    };
  }

  static removeAllListeners() {
    this.syncCompleteListeners.clear();
  }
}

export default NativeCalendarSyncService;

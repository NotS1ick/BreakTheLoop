import { NativeModules, DeviceEventEmitter } from "react-native";

const { NativeCalendarSync } = NativeModules;

export class NativeCalendarService {
  static async syncCalendarForYear(year: number): Promise<any> {
    try {
      const result = await NativeCalendarSync.syncCalendarForYear(year);
      return result ? JSON.parse(result) : null;
    } catch (error) {
      console.error("NativeCalendarService: Sync failed", error);
      throw error;
    }
  }

  static async getCachedEventsForYear(year: number): Promise<any> {
    try {
      const result = await NativeCalendarSync.getCachedEventsForYear(year);
      return result ? JSON.parse(result) : null;
    } catch (error) {
      console.error("NativeCalendarService: Cache read failed", error);
      return null;
    }
  }

  static async saveAccessToken(token: string): Promise<boolean> {
    try {
      return await NativeCalendarSync.saveAccessToken(token);
    } catch (error) {
      console.error("NativeCalendarService: Token save failed", error);
      return false;
    }
  }

  static onSyncComplete(callback: (data: any) => void): () => void {
    const subscription = DeviceEventEmitter.addListener(
      "calendarSyncComplete",
      callback
    );
    return () => subscription.remove();
  }
}

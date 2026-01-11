import { FirebaseAuthService } from "./FirebaseAuthService";
import AsyncStorage from "@react-native-async-storage/async-storage";

export class FirebaseCalendarService {
  static async getAccessToken() {
    try {
      const token = await FirebaseAuthService.getAccessToken();

      if (token != null) {
        return await FirebaseAuthService.refreshToken();
      }

      return null;
    } catch (error) {
      throw new Error("Error retrieving access token: " + error);
    }
  }

  private static getCacheKey(year: number, month: number) {
    return `calendar_events_${year}_${month}`;
  }

  private static getYearCacheKey(year: number) {
    return `calendar_events_year_${year}`;
  }

  static async getCachedEventsForMonth(year: number, month: number) {
    try {
      const key = this.getCacheKey(year, month);
      const cached = await AsyncStorage.getItem(key);
      return cached ? JSON.parse(cached) : null;
    } catch (error) {
      console.error("Error reading from cache", error);
      return null;
    }
  }

  static async getCachedEventsForYear(year: number) {
    try {
      const key = this.getYearCacheKey(year);
      const cached = await AsyncStorage.getItem(key);
      return cached ? JSON.parse(cached) : null;
    } catch (error) {
      console.error("Error reading from cache", error);
      return null;
    }
  }

  static async cacheEventsForMonth(year: number, month: number, data: any) {
    try {
      const key = this.getCacheKey(year, month);
      await AsyncStorage.setItem(key, JSON.stringify(data));
    } catch (error) {
      console.error("Error writing to cache", error);
    }
  }

  static async cacheEventsForYear(year: number, data: any) {
    try {
      const key = this.getYearCacheKey(year);
      await AsyncStorage.setItem(key, JSON.stringify(data));
    } catch (error) {
      console.error("Error writing to cache", error);
    }
  }

  static async syncEventsForYear(year: number) {
    try {
      console.log(`Syncing events for year ${year}...`);
      const events = await this.getEventsForYear(year);
      if (events) {
        await this.cacheEventsForYear(year, events);
        console.log(`Events for year ${year} synced and cached.`);
      }
      return events;
    } catch (error) {
      console.error(`Error syncing events for year ${year}:`, error);
      return null;
    }
  }

  static async getEventsForMonth(year: number, month: number) {
    const startOfMonth = new Date(year, month, 1);
    const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59);

    const params = new URLSearchParams({
      timeMin: startOfMonth.toISOString(),
      timeMax: endOfMonth.toISOString(),
      singleEvents: "true",
      orderBy: "startTime",
    });

    return await this.makeCalendarApiCall(
      `/calendars/primary/events?${params.toString()}`
    );
  }

  static async getEventsForYear(year: number) {
    const startOfYear = new Date(year, 0, 1);
    const endOfYear = new Date(year + 1, 0, 0, 23, 59, 59);

    const params = new URLSearchParams({
      timeMin: startOfYear.toISOString(),
      timeMax: endOfYear.toISOString(),
      singleEvents: "true",
      orderBy: "startTime",
    });

    return await this.makeCalendarApiCall(
      `/calendars/primary/events?${params.toString()}`
    );
  }

  static async makeCalendarApiCall(
    endpoint: string,
    options: RequestInit = {}
  ) {
    const start = Date.now();
    console.log(
      `[API] (${start}) REQUEST START: ${endpoint.substring(0, 50)}...`
    );

    try {
      console.log("[API] Getting tokens...");
      const accessToken = await FirebaseAuthService.getAccessToken();

      if (!accessToken) {
        throw new Error("No access token available");
      }

      const url = `https://www.googleapis.com/calendar/v3${endpoint}`;

      const controller = new AbortController();
      const timeoutMs = 30000;

      const timeoutPromise = new Promise<Response>((_, reject) => {
        const id = setTimeout(() => {
          console.log(`[API] (${Date.now()}) TIMEOUT after ${timeoutMs}ms`);
          controller.abort();
          reject(new Error(`Request timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      });

      console.log(`[API] Fetching URL: ${url}`);

      const fetchPromise = fetch(url, {
        method: options.method || "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          "Cache-Control": "no-cache, no-store, must-revalidate",
          Pragma: "no-cache",
          Expires: "0",
          ...options.headers,
        },
        signal: controller.signal,
        ...options,
      });

      const response = await Promise.race([fetchPromise, timeoutPromise]);

      if (!response.ok) {
        throw new Error(
          `Calendar API request failed: ${response.status} ${response.statusText}`
        );
      }

      const jsonTimeoutPromise = new Promise<any>((_, reject) => {
        setTimeout(() => reject(new Error("JSON parsing timed out")), 10000);
      });

      const output = await Promise.race([response.json(), jsonTimeoutPromise]);

      const duration = Date.now() - start;
      console.log(
        `[API] (${Date.now()}) REQUEST SUCCESS in ${duration}ms. Status: ${
          response.status
        }. Items: ${output.items?.length ?? "?"}`
      );

      if (!response.ok) {
        throw new Error(
          `Calendar API request failed: ${response.status} ${JSON.stringify(
            output
          )}`
        );
      }

      return output;
    } catch (error: any) {
      const duration = Date.now() - start;
      console.error(
        `[API] (${Date.now()}) REQUEST FAILED in ${duration}ms:`,
        error
      );
      throw error;
    }
  }
}

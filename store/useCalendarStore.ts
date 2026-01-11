import { create } from "zustand";
import { FirebaseCalendarService } from "@/services/FirebaseCalendarService";

interface CalendarState {
  events: any[];
  loadedYears: Set<number>;
  isLoading: boolean;
  loadEventsForYear: (year: number, force?: boolean) => Promise<void>;
  syncFromCache: (year: number) => Promise<void>;
  clearEvents: () => void;
  lastSyncStatus: string | null;
  resetSyncStatus: () => void;
}

export const useCalendarStore = create<CalendarState>((set, get) => ({
  events: [],
  loadedYears: new Set(),
  isLoading: false,
  lastSyncStatus: null,
  resetSyncStatus: () => set({ lastSyncStatus: null }),

  loadEventsForYear: async (year: number, force = false) => {
    const { loadedYears, events } = get();

    if (!force && loadedYears.has(year)) {
      return;
    }

    set({ isLoading: true });

    try {
      let currentEvents = [...events];
      let didUpdate = false;

      const mergeEvents = (newEvents: any[]) => {
        const existingIds = new Set(currentEvents.map((e) => e.id));
        const unique = newEvents.filter((e) => !existingIds.has(e.id));
        if (unique.length > 0) {
          currentEvents = [...currentEvents, ...unique];
          didUpdate = true;
        }
      };

      if (!loadedYears.has(year)) {
        const cached = await FirebaseCalendarService.getCachedEventsForYear(
          year
        );
        if (cached?.items) {
          mergeEvents(cached.items);
          if (didUpdate) set({ events: currentEvents });
        }
      }

      let freshData;
      try {
        const Platform = require("react-native").Platform;
        if (Platform.OS === "android") {
          const NativeCalendarSyncService =
            require("@/services/NativeCalendarSyncService").default;
          freshData = await NativeCalendarSyncService.syncNow(year);
        }

        if (!freshData) {
          freshData = await FirebaseCalendarService.getEventsForYear(year);
        }
      } catch (apiError) {
        console.warn("Error fetching events:", apiError);
        set({ isLoading: false });
        return;
      }

      if (freshData?.items) {
        const freshEventsMap = new Map(
          freshData.items.map((e: any) => [e.id, e])
        );
        const oldEventsForYear = currentEvents.filter((e) => {
          const date = e.start.date || e.start.dateTime;
          return new Date(date).getFullYear() === year;
        });

        const newEventsLog: string[] = [];
        const changedEventsLog: string[] = [];

        freshData.items.forEach((freshEvent: any) => {
          const existing = oldEventsForYear.find((e) => e.id === freshEvent.id);
          if (!existing) {
            newEventsLog.push(
              `${freshEvent.summary} (${
                freshEvent.start.dateTime || freshEvent.start.date
              })`
            );
          } else {
            if (existing.updated !== freshEvent.updated) {
              changedEventsLog.push(
                `${freshEvent.summary} (Update: ${freshEvent.updated})`
              );
            }
          }
        });

        if (newEventsLog.length > 0) {
          const msg = `New events: ${newEventsLog.length}`;
          set({ lastSyncStatus: msg });
        }
        if (changedEventsLog.length > 0) {
          const msg = `Updated events: ${changedEventsLog.length}`;
          set({ lastSyncStatus: msg });
        }

        await FirebaseCalendarService.cacheEventsForYear(year, freshData);

        try {
          const NativeCalendarSyncService =
            require("@/services/NativeCalendarSyncService").default;
          await NativeCalendarSyncService.saveEventsToCache(year, freshData);
        } catch (nativeError) {}

        const otherEvents = currentEvents.filter((e) => {
          const date = e.start.date || e.start.dateTime;
          const eYear = new Date(date).getFullYear();
          return eYear !== year;
        });

        const cachedAndFreshMerged = [...otherEvents, ...freshData.items];
        set({
          events: cachedAndFreshMerged,
          loadedYears: new Set(get().loadedYears).add(year),
          isLoading: false,
        });
      } else {
        if (didUpdate) {
          set({
            loadedYears: new Set(get().loadedYears).add(year),
            isLoading: false,
          });
        } else {
          set({ isLoading: false });
        }
      }
    } catch (error) {
      set({ isLoading: false });
    }
  },

  syncFromCache: async (year: number) => {
    try {
      const { events } = get();

      const NativeCalendarSyncService =
        require("@/services/NativeCalendarSyncService").default;
      const cached = await NativeCalendarSyncService.getCachedEvents(year);

      if (cached?.items) {
        const otherEvents = events.filter((e: any) => {
          const date = e.start.date || e.start.dateTime;
          return new Date(date).getFullYear() !== year;
        });

        const mergedEvents = [...otherEvents, ...cached.items];

        set({
          events: mergedEvents,
          loadedYears: new Set(get().loadedYears).add(year),
        });
      } else {
        const legacyCached =
          await FirebaseCalendarService.getCachedEventsForYear(year);
        if (legacyCached?.items) {
          const otherEvents = events.filter((e: any) => {
            const date = e.start.date || e.start.dateTime;
            return new Date(date).getFullYear() !== year;
          });
          const mergedEvents = [...otherEvents, ...legacyCached.items];
          set({
            events: mergedEvents,
            loadedYears: new Set(get().loadedYears).add(year),
          });
        }
      }
    } catch (error) {}
  },

  clearEvents: () => set({ events: [], loadedYears: new Set() }),
}));

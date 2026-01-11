import { create } from "zustand";
import { BlockedApp, BlockingSchedule } from "@/services/AppBlockingService";

interface BlockingState {
  blockedApps: BlockedApp[];
  blockingSchedules: BlockingSchedule[];
  isLoading: boolean;
  error: string | null;

  setBlockedApps: (apps: BlockedApp[]) => void;
  setBlockingSchedules: (schedules: BlockingSchedule[]) => void;
  setIsLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  addBlockedApp: (app: BlockedApp) => void;
  removeBlockedApp: (appId: string) => void;
  addBlockingSchedule: (schedule: BlockingSchedule) => void;
  updateBlockingSchedule: (schedule: BlockingSchedule) => void;
  removeBlockingSchedule: (scheduleId: string) => void;
  resetError: () => void;
}

export const useBlockingStore = create<BlockingState>((set) => ({
  blockedApps: [],
  blockingSchedules: [],
  isLoading: false,
  error: null,

  setBlockedApps: (apps) => set({ blockedApps: apps }),
  setBlockingSchedules: (schedules) => set({ blockingSchedules: schedules }),
  setIsLoading: (loading) => set({ isLoading: loading }),
  setError: (error) => set({ error }),

  addBlockedApp: (app) =>
    set((state) => ({
      blockedApps: [...state.blockedApps, app],
    })),

  removeBlockedApp: (appId) =>
    set((state) => ({
      blockedApps: state.blockedApps.filter((app) => app.id !== appId),
    })),

  addBlockingSchedule: (schedule) =>
    set((state) => ({
      blockingSchedules: [...state.blockingSchedules, schedule],
    })),

  updateBlockingSchedule: (schedule) =>
    set((state) => ({
      blockingSchedules: state.blockingSchedules.map((s) =>
        s.id === schedule.id ? schedule : s
      ),
    })),

  removeBlockingSchedule: (scheduleId) =>
    set((state) => ({
      blockingSchedules: state.blockingSchedules.filter(
        (s) => s.id !== scheduleId
      ),
    })),

  resetError: () => set({ error: null }),
}));

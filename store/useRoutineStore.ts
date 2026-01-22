import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import AppBlockerService from "@/services/AppBlockerService";

export interface Routine {
  id: string;
  name: string;
  enabled: boolean;
  startTime: string;
  endTime: string;
  daysOfWeek: number[];
  blockedApps: string[];
}

interface RoutineState {
  routines: Routine[];
  addRoutine: (routine: Omit<Routine, "id">) => Promise<void>;
  updateRoutine: (routine: Routine) => Promise<void>;
  deleteRoutine: (id: string) => Promise<void>;
  toggleRoutine: (id: string) => Promise<void>;
  syncRoutinesToNative: () => Promise<void>;
}

const syncToNative = async (routines: Routine[]) => {
  try {
    await AppBlockerService.setRoutines(routines);
  } catch (error) {
    console.error("Error syncing routines to native:", error);
  }
};

export const useRoutineStore = create<RoutineState>()(
  persist(
    (set, get) => ({
      routines: [],

      syncRoutinesToNative: async () => {
        const { routines } = get();
        await syncToNative(routines);
      },

      addRoutine: async (routineData) => {
        const newRoutine: Routine = {
          ...routineData,
          id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        };
        set((state) => ({
          routines: [...state.routines, newRoutine],
        }));
        const { routines } = get();
        await syncToNative(routines);
      },

      updateRoutine: async (routine) => {
        set((state) => ({
          routines: state.routines.map((r) =>
            r.id === routine.id ? routine : r,
          ),
        }));
        const { routines } = get();
        await syncToNative(routines);
      },

      deleteRoutine: async (id) => {
        set((state) => ({
          routines: state.routines.filter((r) => r.id !== id),
        }));
        const { routines } = get();
        await syncToNative(routines);
      },

      toggleRoutine: async (id) => {
        set((state) => ({
          routines: state.routines.map((r) =>
            r.id === id ? { ...r, enabled: !r.enabled } : r,
          ),
        }));
        const { routines } = get();
        await syncToNative(routines);
      },
    }),
    {
      name: "routine-storage",
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        if (state?.routines) {
          syncToNative(state.routines);
        }
      },
    },
  ),
);

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface UserData {
  uid: string;
  name: string | null;
  email: string | null;
  photoURL: string | null;
  accessToken: string | null;
}

interface AuthState {
  userData: UserData | null;
  setUserData: (data: UserData) => void;
  clearUserData: () => void;
  isAuthenticated: boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      userData: null,
      isAuthenticated: false,
      setUserData: (data) => set({ userData: data, isAuthenticated: true }),
      clearUserData: () => set({ userData: null, isAuthenticated: false }),
    }),
    {
      name: "auth-storage",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

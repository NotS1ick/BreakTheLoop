import React, { useState } from "react";
import { FirebaseAuthService } from "../services/FirebaseAuthService";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthStore } from "../store/useAuthStore";
import { useRouter } from "expo-router";
import BackgroundSyncService from "../tasks/CalendarSync";
import {
  useToast,
  Toast,
  ToastTitle,
  ToastDescription,
} from "@/components/ui/toast";

const Login = () => {
  const [loading, setLoading] = useState(false);
  const setUserData = useAuthStore((state) => state.setUserData);
  const router = useRouter();

  const [toastId, setToastId] = React.useState(0);
  const toast = useToast();

  const showNewToast = (userData: any) => {
    const newId = `toast-${Date.now()}`;

    toast.show({
      id: newId,
      placement: "top",
      duration: 3000,
      render: ({ id }) => (
        <Toast action="success" variant="solid">
          <ToastTitle className="font-ndot">Hello, {userData.name}!</ToastTitle>
          <ToastDescription className="font-ndot">
            Login successful. Redirecting...
          </ToastDescription>
        </Toast>
      ),
    });

    setUserData(userData);

    setTimeout(() => {
      router.replace("/(tabs)");
    }, 1500);
  };

  const handleToast = (userData: any) => {
    showNewToast(userData);
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      const result = await FirebaseAuthService.signIn();

      if (result == null) {
        Alert.alert("Login Failed", "Unable to sign in with Google");
        throw new Error("Login failed: No result from signIn");
      }

      if (result.success && result.user && result.user.name) {
        if (result.accessToken) {
          try {
            const NativeCalendarSyncService =
              require("../services/NativeCalendarSyncService").default;
            await NativeCalendarSyncService.saveAccessToken(result.accessToken);
            console.log("[Login] Access token saved to native storage");
          } catch (nativeError) {
            console.warn(
              "[Login] Failed to save token to native:",
              nativeError,
            );
          }
        }

        await BackgroundSyncService.start();
        const userData = {
          ...result.user,
          accessToken: result.accessToken || null,
        };

        handleToast(userData);
      } else {
        Alert.alert("Sign In Failed", result.error || "Unknown error occurred");
      }
    } catch (error) {
      Alert.alert("Error", "An unexpected error occurred during sign in");
      console.error("Sign in error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleClearStoredData = async () => {
    try {
      await FirebaseAuthService.clearStoredData();
      Alert.alert("Success", "Stored authentication data cleared");
      console.log("Stored data cleared");
    } catch (error) {
      Alert.alert("Error", "Failed to clear stored data");
      console.error("Clear data error:", error);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View className={"flex flex-col items-center justify-center gap-[20]"}>
          <Text className={"font-ndot text-center text-[16px] text-[white]"}>
            To link the app with a calendar, please login.
          </Text>
        </View>
        <View style={styles.signInContainer}>
          <TouchableOpacity
            style={[styles.signInButton, loading && styles.disabledButton]}
            onPress={handleGoogleSignIn}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text
                className={"font-ndot text-center text-[16px] text-[white]"}
              >
                Login with Google
              </Text>
            )}
          </TouchableOpacity>
          <Text
            className={
              "font-ndot mt-[15] max-w-[250px] text-center text-[11px] text-[white] opacity-60"
            }
          >
            your data will be used according to the local laws
          </Text>
        </View>
      </View>
    </View>
  );
};

export default Login;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#161616",
    justifyContent: "center",
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
    gap: 27,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 80,
  },
  appTitle: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: "#ccc",
    textAlign: "center",
  },
  signInContainer: {
    width: "100%",
    alignItems: "center",
  },
  signInButton: {
    backgroundColor: "#F20F0C",
    maxWidth: 170,
    paddingVertical: 15,
    paddingHorizontal: 10,
    borderRadius: 8,
    width: "100%",
    alignItems: "center",
  },
  disabledButton: {
    backgroundColor: "#666",
  },
  signInButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
  infoText: {
    color: "#aaa",
    fontSize: 14,
    textAlign: "center",
    marginTop: 24,
    lineHeight: 20,
  },
  debugButton: {
    backgroundColor: "#333",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 4,
    marginTop: 20,
    borderWidth: 1,
    borderColor: "#555",
  },
  debugButtonText: {
    color: "#ccc",
    fontSize: 12,
  },
});

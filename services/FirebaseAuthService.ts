import { getApp, getApps } from "@react-native-firebase/app";
import {
  getAuth,
  signInWithCredential,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  reload,
  getIdToken,
} from "@react-native-firebase/auth";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import AsyncStorage from "@react-native-async-storage/async-storage";

export class FirebaseAuthService {
  static isConfigured = false;
  static initPromise: Promise<void> | null = null;

  static async configure() {
    if (this.initPromise) {
      return this.initPromise;
    }

    if (this.isConfigured) {
      console.log("Firebase Auth already configured");
      return Promise.resolve();
    }

    this.initPromise = (async () => {
      try {
        if (getApps().length === 0) {
          console.error(
            "Firebase not auto-initialized. Check google-services.json placement.",
          );
          throw new Error("Firebase initialization failed");
        }

        console.log("Firebase app initialized:", getApp().name);

        GoogleSignin.configure({
          webClientId:
            "321853987880-rtguf4p8ebjf7ceetke2851bnh68sohq.apps.googleusercontent.com",
          scopes: [
            "https://www.googleapis.com/auth/calendar.readonly",
            "https://www.googleapis.com/auth/calendar.events.readonly",
          ],
          offlineAccess: true,
        });

        this.isConfigured = true;
        console.log("Firebase Auth configured successfully");
      } catch (error) {
        console.error("Error configuring Firebase Auth:", error);
        this.initPromise = null;
        throw error;
      }
    })();

    return this.initPromise;
  }

  private static async ensureConfigured() {
    if (!this.isConfigured) {
      await this.configure();
    }
  }

  static async signIn() {
    try {
      await this.ensureConfigured();
      console.log("Starting sign-in process...");

      await GoogleSignin.hasPlayServices();
      console.log("Play Services available");

      const signInResult = await GoogleSignin.signIn();
      console.log("Google sign-in result received");

      if (!signInResult?.data?.idToken) {
        throw new Error("No ID token received from Google Sign-in");
      }

      const googleCredential = GoogleAuthProvider.credential(
        signInResult.data.idToken,
      );

      if (!googleCredential) {
        throw new Error("Failed to create Google credential");
      }

      console.log("Signing in to Firebase...");
      const userCredential = await signInWithCredential(
        getAuth(),
        googleCredential,
      );

      if (!userCredential?.user) {
        throw new Error("No user information available after sign-in");
      }

      console.log("Firebase sign-in successful");

      const tokens = await GoogleSignin.getTokens();
      const accessToken = tokens.accessToken;

      this.cacheToken(accessToken);

      const userData = {
        uid: userCredential.user.uid,
        name: userCredential.user.displayName,
        email: userCredential.user.email,
        photoURL: userCredential.user.photoURL,
        accessToken: accessToken,
      };

      try {
        await AsyncStorage.setItem("userData", JSON.stringify(userData));
        console.log("User data stored successfully");
      } catch (storageError) {
        console.warn("Failed to store user data:", storageError);
      }

      return {
        success: true,
        user: {
          uid: userCredential.user.uid,
          name: userCredential.user.displayName,
          email: userCredential.user.email,
          photoURL: userCredential.user.photoURL,
        },
        accessToken: accessToken,
      };
    } catch (error: any) {
      console.error("Error during sign-in:", error);

      return {
        success: false,
        error: error.message || "Unknown error occurred during sign-in",
        errorCode: error.code,
      };
    }
  }

  static async signOut() {
    try {
      await this.ensureConfigured();

      if (!getAuth().currentUser && !(await GoogleSignin.getCurrentUser())) {
        console.log("Already signed out");
        return { success: true, message: "Already signed out" };
      }

      const userInfo = await GoogleSignin.getCurrentUser();

      if (userInfo) {
        await GoogleSignin.signOut();
        console.log("Google sign out successful");
      }

      const firebaseUser = getAuth().currentUser;

      if (firebaseUser) {
        await signOut(getAuth());
        console.log("Firebase sign out successful");
      }

      await AsyncStorage.multiRemove(["userData"]);
      console.log("Sign out completed");

      return { success: true };
    } catch (error: any) {
      console.error("Error during sign-out:", error);
      return { success: false, error: error.message };
    }
  }

  static async getCurrentUser() {
    try {
      await this.ensureConfigured();

      const firebaseUser = getAuth().currentUser;

      if (!firebaseUser) {
        return { isSignedIn: false, message: "No user is currently signed in" };
      }

      let accessToken = null;

      try {
        const tokens = await this.getTokensSafe();
        accessToken = tokens.accessToken;
      } catch (tokenError) {
        console.warn(
          "Could not get fresh token, trying stored data:",
          tokenError,
        );
        const storedData = await AsyncStorage.getItem("userData");
        const userData = storedData ? JSON.parse(storedData) : null;
        accessToken = userData?.accessToken;
      }

      return {
        user: {
          uid: firebaseUser.uid,
          name: firebaseUser.displayName,
          email: firebaseUser.email,
          photoURL: firebaseUser.photoURL,
        },
        accessToken: accessToken,
        isSignedIn: true,
      };
    } catch (error: any) {
      console.error("Error retrieving current user:", error);
      throw new Error("Error retrieving current user: " + error.message);
    }
  }

  private static tokenPromise: Promise<any> | null = null;
  private static cachedAccessToken: string | null = null;
  private static tokenCacheTime: number = 0;
  private static readonly TOKEN_CACHE_DURATION = 55 * 60 * 1000;

  private static async getTokensSafe() {
    if (this.tokenPromise) {
      return this.tokenPromise;
    }

    this.tokenPromise = GoogleSignin.getTokens()
      .then((tokens) => {
        if (tokens?.accessToken) {
          this.cachedAccessToken = tokens.accessToken;
          this.tokenCacheTime = Date.now();
          console.log("[FirebaseAuthService] Token cached successfully");
        }
        return tokens;
      })
      .catch((error) => {
        throw error;
      })
      .finally(() => {
        this.tokenPromise = null;
      });

    return this.tokenPromise;
  }

  private static getCachedToken(): string | null {
    if (this.cachedAccessToken && this.tokenCacheTime) {
      const age = Date.now() - this.tokenCacheTime;
      if (age < this.TOKEN_CACHE_DURATION) {
        console.log(
          `[FirebaseAuthService] Using cached token (age: ${Math.round(
            age / 1000,
          )}s)`,
        );
        return this.cachedAccessToken;
      }
      console.log("[FirebaseAuthService] Cached token expired");
    }
    return null;
  }

  static cacheToken(token: string) {
    this.cachedAccessToken = token;
    this.tokenCacheTime = Date.now();
  }

  private static async withTimeout<T>(
    promise: Promise<T>,
    ms: number,
    label: string,
  ): Promise<T> {
    const timeout = new Promise<T>((_, reject) =>
      setTimeout(
        () => reject(new Error(`${label} timed out after ${ms}ms`)),
        ms,
      ),
    );
    return Promise.race([promise, timeout]);
  }

  static async getAccessToken() {
    try {
      await this.ensureConfigured();

      const firebaseUser = getAuth().currentUser;
      if (!firebaseUser) {
        throw new Error("No user is currently signed in");
      }

      const cachedToken = this.getCachedToken();
      if (cachedToken) {
        return cachedToken;
      }

      let userInfo = GoogleSignin.getCurrentUser();

      if (!userInfo) {
        console.log(
          "[FirebaseAuthService] No Google user found, attempting silent sign-in...",
        );
        try {
          const response = await this.withTimeout(
            GoogleSignin.signInSilently(),
            15000,
            "GoogleSignin.signInSilently",
          );
          userInfo = response ? response.data : null;
        } catch (silentError) {
          console.warn(
            "[FirebaseAuthService] Silent sign-in failed:",
            silentError,
          );
        }
      }

      if (!userInfo) {
        throw new Error("Google Sign-in required");
      }

      try {
        const tokens = await this.withTimeout(
          this.getTokensSafe(),
          15000,
          "GoogleSignin.getTokens",
        );
        return tokens.accessToken;
      } catch (tokenError: any) {
        console.warn(
          "[FirebaseAuthService] getTokens failed, checking cache...",
          tokenError.message,
        );
        if (this.cachedAccessToken) {
          console.log("[FirebaseAuthService] Using cached token as fallback");
          return this.cachedAccessToken;
        }
        throw tokenError;
      }
    } catch (error: any) {
      console.error(
        "[FirebaseAuthService] Error retrieving access token:",
        error,
      );
      throw new Error("Error retrieving access token: " + error.message);
    }
  }

  static async refreshToken() {
    try {
      await this.ensureConfigured();

      const firebaseUser = getAuth().currentUser;
      if (firebaseUser) {
        try {
          await this.withTimeout(
            getIdToken(firebaseUser, true),
            15000,
            "getIdToken",
          );
        } catch (e) {
          console.warn(
            "[FirebaseAuthService] Firebase token refresh failed:",
            e,
          );
        }
      }

      let googleUser = GoogleSignin.getCurrentUser();

      if (!googleUser) {
        console.log(
          "[FirebaseAuthService] No Google user found, attempting silent sign-in...",
        );
        try {
          const response = await this.withTimeout(
            GoogleSignin.signInSilently(),
            15000,
            "GoogleSignin.signInSilently",
          );
          googleUser = response ? response.data : null;
        } catch (silentError) {
          console.warn(
            "[FirebaseAuthService] Silent sign-in failed:",
            silentError,
          );
        }
      }

      if (!googleUser) {
        if (this.cachedAccessToken) {
          console.log(
            "[FirebaseAuthService] No Google user, using cached token",
          );
          return this.cachedAccessToken;
        }
        throw new Error("User not signed in to Google");
      }

      try {
        const tokens = await this.withTimeout(
          this.getTokensSafe(),
          15000,
          "GoogleSignin.getTokens",
        );
        console.log(
          "[FirebaseAuthService] Google tokens refreshed successfully",
        );
        return tokens.accessToken;
      } catch (tokenError: any) {
        console.warn(
          "[FirebaseAuthService] getTokens failed in refresh, checking cache...",
          tokenError.message,
        );
        if (this.cachedAccessToken) {
          console.log("[FirebaseAuthService] Using cached token as fallback");
          return this.cachedAccessToken;
        }
        throw tokenError;
      }
    } catch (error: any) {
      console.error(
        "[FirebaseAuthService] Error refreshing access token:",
        error,
      );
      if (this.cachedAccessToken) {
        console.log(
          "[FirebaseAuthService] Returning cached token after refresh error",
        );
        return this.cachedAccessToken;
      }
      throw new Error("Error refreshing access token: " + error.message);
    }
  }

  static async isSignedIn() {
    try {
      await this.ensureConfigured();

      const firebaseUser = getAuth().currentUser;
      const userInfo = await GoogleSignin.getCurrentUser();
      const googleSignedIn = !!userInfo;

      return !!firebaseUser && googleSignedIn;
    } catch (error) {
      console.error("Error checking sign-in status:", error);
      return false;
    }
  }

  static onAuthStateChanged(callback: (user: any) => void) {
    return onAuthStateChanged(getAuth(), callback);
  }

  static async clearStoredData() {
    try {
      await AsyncStorage.multiRemove(["userData"]);
      console.log("Stored auth data cleared");
    } catch (error) {
      console.error("Error clearing stored data:", error);
    }
  }

  static async checkSession() {
    try {
      await this.ensureConfigured();

      const user = getAuth().currentUser;
      if (user) {
        console.log("Verifying user session...");
        await reload(user);
        console.log("User session is valid");
        return true;
      }
      return false;
    } catch (error: any) {
      console.error("Session verification failed:", error);
      if (
        error.code === "auth/user-token-expired" ||
        error.code === "auth/user-disabled" ||
        error.code === "auth/user-not-found" ||
        error.code === "auth/invalid-credential"
      ) {
        console.log("Forcing sign out due to invalid session");
        await this.signOut();
      }
      return false;
    }
  }
}

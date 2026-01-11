package com.nots1ick.BreakTheLoop

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.SharedPreferences
import android.os.Build
import android.util.Log
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import kotlinx.coroutines.*
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.Calendar

class NativeCalendarSyncModule(reactContext: ReactApplicationContext) : 
    ReactContextBaseJavaModule(reactContext) {
    
    private val TAG = "NativeCalendarSync"
    private val authPrefs: SharedPreferences = 
        reactContext.getSharedPreferences("GoogleAuth", Context.MODE_PRIVATE)
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    
    private val syncCompleteReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            Log.d(TAG, "Received sync complete broadcast")
            sendEventToJS("nativeCalendarSyncComplete", Arguments.createMap().apply {
                putBoolean("success", true)
                putString("timestamp", System.currentTimeMillis().toString())
            })
        }
    }
    
    init {
        val filter = IntentFilter("com.nots1ick.BreakTheLoop.CALENDAR_SYNC_COMPLETE")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            reactContext.registerReceiver(syncCompleteReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            reactContext.registerReceiver(syncCompleteReceiver, filter)
        }
    }

    override fun getName(): String = "NativeCalendarSync"

    @ReactMethod
    fun startNativeSync(promise: Promise) {
        try {
            Log.d(TAG, "Starting native calendar sync service...")
            CalendarSyncService.start(reactApplicationContext)
            promise.resolve(true)
        } catch (e: Exception) {
            Log.e(TAG, "Error starting native sync service", e)
            promise.reject("ERROR", e.message)
        }
    }
    
    @ReactMethod
    fun stopNativeSync(promise: Promise) {
        try {
            Log.d(TAG, "Stopping native calendar sync service...")
            CalendarSyncService.stop(reactApplicationContext)
            promise.resolve(true)
        } catch (e: Exception) {
            Log.e(TAG, "Error stopping native sync service", e)
            promise.reject("ERROR", e.message)
        }
    }
    
    @ReactMethod
    fun isNativeSyncRunning(promise: Promise) {
        promise.resolve(CalendarSyncService.isRunning)
    }

    @ReactMethod
    fun syncCalendarForYear(year: Int, promise: Promise) {
        scope.launch {
            try {
                val accessToken = authPrefs.getString("access_token", null)
                
                if (accessToken == null) {
                    promise.reject("NO_TOKEN", "No access token available")
                    return@launch
                }

                Log.d(TAG, "Starting native calendar sync for year $year")
                
                val events = fetchCalendarEvents(accessToken, year)
                
                if (events != null) {
                    val cacheKey = "calendar_events_year_$year"
                    val prefs = reactApplicationContext.getSharedPreferences("CalendarCache", Context.MODE_PRIVATE)
                    prefs.edit().putString(cacheKey, events.toString()).apply()
                    
                    sendEventToJS("calendarSyncComplete", Arguments.createMap().apply {
                        putString("year", year.toString())
                        putString("data", events.toString())
                    })
                    
                    promise.resolve(events.toString())
                } else {
                    promise.reject("FETCH_FAILED", "Failed to fetch calendar events")
                }
            } catch (e: Exception) {
                Log.e(TAG, "Error syncing calendar", e)
                promise.reject("ERROR", e.message)
            }
        }
    }

    @ReactMethod
    fun getCachedEventsForYear(year: Int, promise: Promise) {
        try {
            val cacheKey = "calendar_events_year_$year"
            val prefs = reactApplicationContext.getSharedPreferences("CalendarCache", Context.MODE_PRIVATE)
            val cached = prefs.getString(cacheKey, null)
            
            if (cached != null) {
                promise.resolve(cached)
            } else {
                promise.resolve(null)
            }
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun saveAccessToken(token: String, promise: Promise) {
        try {
            authPrefs.edit().putString("access_token", token).apply()
            Log.d(TAG, "Access token saved to native storage")
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun saveEventsToCache(year: Int, eventsJson: String, promise: Promise) {
        try {
            val cacheKey = "calendar_events_year_$year"
            val prefs = reactApplicationContext.getSharedPreferences("CalendarCache", Context.MODE_PRIVATE)
            prefs.edit().putString(cacheKey, eventsJson).apply()
            Log.d(TAG, "Events saved to native cache for year $year")
            
            val intent = Intent("com.nots1ick.BreakTheLoop.CALENDAR_DATA_UPDATED")
            intent.setPackage(reactApplicationContext.packageName)
            reactApplicationContext.sendBroadcast(intent)
            
            promise.resolve(true)
        } catch (e: Exception) {
            Log.e(TAG, "Error saving events to cache", e)
            promise.reject("ERROR", e.message)
        }
    }
    
    @ReactMethod
    fun addListener(eventName: String) {
    }
    
    @ReactMethod
    fun removeListeners(count: Int) {
    }

    private fun fetchCalendarEvents(accessToken: String, year: Int): JSONObject? {
        var connection: HttpURLConnection? = null
        try {
            val calendar = Calendar.getInstance()
            calendar.set(year, 0, 1, 0, 0, 0)
            calendar.set(Calendar.MILLISECOND, 0)
            val timeMin = calendar.time.toInstant().toString()
            
            calendar.set(year + 1, 0, 1, 0, 0, 0)
            val timeMax = calendar.time.toInstant().toString()
            
            val urlString = "https://www.googleapis.com/calendar/v3/calendars/primary/events?" +
                    "timeMin=$timeMin&timeMax=$timeMax&singleEvents=true&orderBy=startTime"
            
            Log.d(TAG, "Fetching URL: $urlString")
            
            val url = URL(urlString)
            connection = url.openConnection() as HttpURLConnection
            connection.requestMethod = "GET"
            connection.setRequestProperty("Authorization", "Bearer $accessToken")
            connection.setRequestProperty("Content-Type", "application/json")
            connection.connectTimeout = 30000
            connection.readTimeout = 30000
            
            val responseCode = connection.responseCode
            Log.d(TAG, "Response code: $responseCode")
            
            if (responseCode == HttpURLConnection.HTTP_OK) {
                val reader = BufferedReader(InputStreamReader(connection.inputStream))
                val response = reader.readText()
                reader.close()
                
                val jsonResponse = JSONObject(response)
                val itemCount = jsonResponse.optJSONArray("items")?.length() ?: 0
                Log.d(TAG, "Successfully fetched $itemCount events")
                
                return jsonResponse
            } else if (responseCode == HttpURLConnection.HTTP_UNAUTHORIZED) {
                Log.w(TAG, "Token expired - need to refresh from JS")
                return null
            } else {
                Log.e(TAG, "Calendar API error: $responseCode")
                return null
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error fetching calendar events", e)
            return null
        } finally {
            connection?.disconnect()
        }
    }

    private fun sendEventToJS(eventName: String, params: WritableMap?) {
        try {
            if (reactApplicationContext.hasActiveReactInstance()) {
                reactApplicationContext
                    .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit(eventName, params)
            }
        } catch (e: Exception) {
            Log.w(TAG, "Could not send event to JS: ${e.message}")
        }
    }

    override fun invalidate() {
        super.invalidate()
        try {
            reactApplicationContext.unregisterReceiver(syncCompleteReceiver)
        } catch (e: Exception) {
            Log.w(TAG, "Error unregistering receiver: ${e.message}")
        }
        scope.cancel()
    }
}
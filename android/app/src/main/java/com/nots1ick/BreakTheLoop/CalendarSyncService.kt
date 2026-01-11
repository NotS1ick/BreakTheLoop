package com.nots1ick.BreakTheLoop

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import kotlinx.coroutines.*
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.Calendar

class CalendarSyncService : Service() {
    
    companion object {
        private const val TAG = "CalendarSyncService"
        private const val CHANNEL_ID = "calendar_sync_channel"
        private const val NOTIFICATION_ID = 12345
        private const val SYNC_INTERVAL_MS = 10000L
        
        @Volatile
        var isRunning = false
            private set
        
        fun start(context: Context) {
            val intent = Intent(context, CalendarSyncService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }
        
        fun stop(context: Context) {
            val intent = Intent(context, CalendarSyncService::class.java)
            context.stopService(intent)
        }
    }
    
    private var wakeLock: PowerManager.WakeLock? = null
    private var handlerThread: HandlerThread? = null
    private var handler: Handler? = null
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    private var syncCount = 0
    
    private val syncRunnable: Runnable = object : Runnable {
        override fun run() {
            if (!isRunning) {
                return
            }
            
            syncCount++
            
            acquireWakeLock()
            
            val currentRunnable = this
            
            scope.launch {
                try {
                    performSync()
                } catch (e: Exception) {
                } finally {
                    handler?.postDelayed(currentRunnable, SYNC_INTERVAL_MS)
                    releaseWakeLock()
                }
            }
        }
    }
    
    override fun onCreate() {
        super.onCreate()
        
        createNotificationChannel()
        
        handlerThread = HandlerThread("CalendarSyncThread").apply { start() }
        handler = Handler(handlerThread!!.looper)
        
        isRunning = true
    }
    
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        
        startForeground(NOTIFICATION_ID, createNotification("Starting sync..."))
        
        handler?.post(syncRunnable)
        
        updateNotification("Calendar sync active")
        
        return START_STICKY
    }
    
    override fun onDestroy() {
        isRunning = false
        
        handler?.removeCallbacks(syncRunnable)
        handlerThread?.quitSafely()
        scope.cancel()
        releaseWakeLock()
        
        super.onDestroy()
    }
    
    override fun onBind(intent: Intent?): IBinder? = null
    
    private fun acquireWakeLock() {
        if (wakeLock == null) {
            val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
            wakeLock = pm.newWakeLock(
                PowerManager.PARTIAL_WAKE_LOCK,
                "BreakTheLoop:CalendarSyncWakeLock"
            )
        }
        
        wakeLock?.let {
            if (!it.isHeld) {
                it.acquire(60000L)
            }
        }
    }
    
    private fun releaseWakeLock() {
        wakeLock?.let {
            if (it.isHeld) {
                it.release()
            }
        }
    }
    
    private suspend fun performSync() {
        val authPrefs = getSharedPreferences("GoogleAuth", Context.MODE_PRIVATE)
        val accessToken = authPrefs.getString("access_token", null)
        
        if (accessToken == null) {
            updateNotification("Sync: No token")
            return
        }
        
        updateNotification("Sync: Fetching from Google...")
        
        val year = Calendar.getInstance().get(Calendar.YEAR)
        
        val cacheKey = "calendar_events_year_$year"
        val prefs = getSharedPreferences("CalendarCache", Context.MODE_PRIVATE)
        val previousCached = prefs.getString(cacheKey, null)
        val previousEventsMap = parseEventsToMap(previousCached)
        
        val newEvents = fetchCalendarEvents(accessToken, year)
        
        if (newEvents != null) {
            val newEventsArray = newEvents.optJSONArray("items")
            val newItemCount = newEventsArray?.length() ?: 0
            
            
            var newCount = 0
            var updatedCount = 0
            
            if (newEventsArray != null) {
                for (i in 0 until newEventsArray.length()) {
                    val event = newEventsArray.optJSONObject(i) ?: continue
                    val eventId = event.optString("id", "")
                    val eventSummary = event.optString("summary", "No title")
                    val eventUpdated = event.optString("updated", "")
                    val startObj = event.optJSONObject("start")
                    val eventStart = startObj?.optString("dateTime") 
                        ?: startObj?.optString("date") 
                        ?: "Unknown"
                    
                    val previousEvent = previousEventsMap[eventId]
                    
                    if (previousEvent == null) {
                        newCount++
                    } else {
                        val prevUpdated = previousEvent.optString("updated", "")
                        if (prevUpdated != eventUpdated) {
                            updatedCount++
                        }
                    }
                }
            }
            
            if (newCount > 0 || updatedCount > 0) {
                updateNotification("Sync: $newCount new, $updatedCount updated")
            } else {
                updateNotification("Sync: $newItemCount events (no changes)")
            }
            
            prefs.edit().putString(cacheKey, newEvents.toString()).apply()
            
            val broadcastIntent = Intent("com.nots1ick.BreakTheLoop.CALENDAR_SYNC_COMPLETE")
            broadcastIntent.setPackage(packageName)
            broadcastIntent.putExtra("newEvents", newCount)
            broadcastIntent.putExtra("updatedEvents", updatedCount)
            sendBroadcast(broadcastIntent)
        } else {
            updateNotification("Sync: Failed")
        }
    }
    
    private fun parseEventsToMap(jsonString: String?): Map<String, JSONObject> {
        if (jsonString == null) return emptyMap()
        
        val map = mutableMapOf<String, JSONObject>()
        try {
            val json = JSONObject(jsonString)
            val items = json.optJSONArray("items") ?: return emptyMap()
            
            for (i in 0 until items.length()) {
                val event = items.optJSONObject(i) ?: continue
                val id = event.optString("id", "")
                if (id.isNotEmpty()) {
                    map[id] = event
                }
            }
        } catch (e: Exception) {
            // ignore
        }
        return map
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
            
            
            val url = URL(urlString)
            connection = url.openConnection() as HttpURLConnection
            connection.requestMethod = "GET"
            connection.setRequestProperty("Authorization", "Bearer $accessToken")
            connection.setRequestProperty("Content-Type", "application/json")
            connection.connectTimeout = 30000
            connection.readTimeout = 30000
            
            val responseCode = connection.responseCode
            
            if (responseCode == HttpURLConnection.HTTP_OK) {
                val reader = BufferedReader(InputStreamReader(connection.inputStream))
                val response = reader.readText()
                reader.close()
                return JSONObject(response)
            } else if (responseCode == HttpURLConnection.HTTP_UNAUTHORIZED) {
                return null
            } else {
                return null
            }
        } catch (e: Exception) {
            return null
        } finally {
            connection?.disconnect()
        }
    }
    
    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Calendar Sync",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Background calendar synchronization"
                setShowBadge(false)
            }
            
            val notificationManager = getSystemService(NotificationManager::class.java)
            notificationManager.createNotificationChannel(channel)
        }
    }
    
    private fun createNotification(text: String): Notification {
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            packageManager.getLaunchIntentForPackage(packageName),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Calendar Sync Active")
            .setContentText(text)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setOngoing(true)
            .setContentIntent(pendingIntent)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }
    
    private fun updateNotification(text: String) {
        val notificationManager = getSystemService(NotificationManager::class.java)
        notificationManager.notify(NOTIFICATION_ID, createNotification(text))
    }
}

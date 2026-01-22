package com.nots1ick.BreakTheLoop

import android.accessibilityservice.AccessibilityService
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.view.accessibility.AccessibilityEvent
import android.widget.Toast
import android.os.Handler
import android.os.Looper
import android.content.SharedPreferences
import android.content.pm.PackageManager
import androidx.core.app.NotificationCompat

class AppBlockerAccessibilityService : AccessibilityService() {

    private var currentPackage = ""
    private val sharedPreferences by lazy {
        getSharedPreferences("AppBlocker", Context.MODE_PRIVATE)
    }
    
    private val handler = Handler(Looper.getMainLooper())
    private lateinit var notificationManager: NotificationManager
    private val CHANNEL_ID = "app_blocker_notifications"
    private val STATUS_CHANNEL_ID = "app_blocker_status"
    private val PERSISTENT_NOTIFICATION_ID = 99999
    private val blockedNotifications = mutableMapOf<String, Int>()
    
    private var bufferWindows = mutableListOf<Pair<Long, Long>>()
    private var eventWindows = mutableListOf<Pair<Long, Long>>()

    private val prefListener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
        if (key == "blocked_apps" || key == "event_blocked_apps") {
            updatePersistentNotification()
        } else if (key == "blocking_buffer_ms" || key == "blocking_schedule" || key == "routines") {
            updateBlockingWindows()
        }
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        
        notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        createNotificationChannel()
        
        sharedPreferences.registerOnSharedPreferenceChangeListener(prefListener)
        updateBlockingWindows()
        
        val blockedAppsFilter = android.content.IntentFilter("com.nots1ick.BreakTheLoop.UPDATE_BLOCKED_APPS")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(updateReceiver, blockedAppsFilter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            registerReceiver(updateReceiver, blockedAppsFilter)
        }
        
        val calendarFilter = android.content.IntentFilter().apply {
            addAction("com.nots1ick.BreakTheLoop.CALENDAR_DATA_UPDATED")
            addAction("com.nots1ick.BreakTheLoop.CALENDAR_SYNC_COMPLETE")
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(calendarUpdateReceiver, calendarFilter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            registerReceiver(calendarUpdateReceiver, calendarFilter)
        }
        
        updatePersistentNotification()
        
        
        Toast.makeText(this, "App Blocker Active", Toast.LENGTH_SHORT).show()
        
        startForegroundCheck()
    }
    
    private val calendarUpdateReceiver = object : android.content.BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            updateBlockingWindows()
        }
    }

    private val foregroundCheckRunnable = object : Runnable {
        override fun run() {
            try {
                val root = rootInActiveWindow
                if (root != null) {
                    val pkg = root.packageName
                    if (pkg != null && pkg.toString().isNotEmpty()) {
                        val newPackage = pkg.toString()
                        if (newPackage != currentPackage) {
                            currentPackage = newPackage
                        }
                    }
                }
            } catch (e: Exception) {
                // ignore
            }
            
            if (currentPackage.isNotEmpty()) {
                if (isAppBlocked(currentPackage)) {
                    blockApp(currentPackage)
                }
            }
            handler.postDelayed(this, 1000)
        }
    }

    private fun startForegroundCheck() {
        handler.post(foregroundCheckRunnable)
    }

    private fun stopForegroundCheck() {
        handler.removeCallbacks(foregroundCheckRunnable)
    }

    private val updateReceiver = object : android.content.BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            updatePersistentNotification()
            updateBlockingWindows()
        }
    }


    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event?.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
            return
        }

        val packageName = event.packageName?.toString() ?: return
        
        if (packageName == currentPackage || packageName == this.packageName) {
            return
        }
        
        
        currentPackage = packageName
        
        if (isAppBlocked(packageName)) {
            blockApp(packageName)
        }
    }

    private fun isAppBlocked(packageName: String): Boolean {
        try {
            val now = System.currentTimeMillis()
            val blockingBufferMs = sharedPreferences.getLong("blocking_buffer_ms", 0L)
            
            val blockedApps = sharedPreferences.getStringSet("blocked_apps", mutableSetOf()) ?: mutableSetOf()
            val eventBlockedApps = sharedPreferences.getStringSet("event_blocked_apps", mutableSetOf()) ?: mutableSetOf()
            
            val inEvent = isEventTime(now, blockingBufferMs)
            
            val inBuffer = isBufferTime(now, blockingBufferMs)
            
            
            if (inEvent && eventBlockedApps.contains(packageName)) {
                return true
            }
            

            if (inBuffer && !inEvent && blockedApps.contains(packageName)) {
                return true
            }
            
            if (isBlockedByRoutine(packageName, now)) {
                return true
            }
            
            return false
        } catch (e: Exception) {
            return false
        }
    }
    
    private fun isBlockedByRoutine(packageName: String, now: Long): Boolean {
        try {
            val routinesJson = sharedPreferences.getString("routines", "[]") ?: "[]"
            val routinesArray = org.json.JSONArray(routinesJson)
            
            val blockedApps = sharedPreferences.getStringSet("blocked_apps", mutableSetOf()) ?: mutableSetOf()
            
            if (!blockedApps.contains(packageName)) {
                return false
            }
            
            val calendar = java.util.Calendar.getInstance()
            calendar.timeInMillis = now
            val currentDayOfWeek = calendar.get(java.util.Calendar.DAY_OF_WEEK) - 1 // 0 = Sunday
            val currentHour = calendar.get(java.util.Calendar.HOUR_OF_DAY)
            val currentMinute = calendar.get(java.util.Calendar.MINUTE)
            val currentTimeMinutes = currentHour * 60 + currentMinute
            
            for (i in 0 until routinesArray.length()) {
                val routine = routinesArray.optJSONObject(i) ?: continue
                
                val enabled = routine.optBoolean("enabled", false)
                if (!enabled) continue
                
                val daysOfWeek = routine.optJSONArray("daysOfWeek")
                if (daysOfWeek == null) continue
                
                var dayMatches = false
                for (j in 0 until daysOfWeek.length()) {
                    if (daysOfWeek.optInt(j) == currentDayOfWeek) {
                        dayMatches = true
                        break
                    }
                }
                if (!dayMatches) continue
                
                val startTime = routine.optString("startTime", "")
                val endTime = routine.optString("endTime", "")
                
                if (startTime.isEmpty() || endTime.isEmpty()) continue
                
                val startParts = startTime.split(":")
                val endParts = endTime.split(":")
                
                if (startParts.size != 2 || endParts.size != 2) continue
                
                val startMinutes = startParts[0].toIntOrNull()?.times(60)?.plus(startParts[1].toIntOrNull() ?: 0) ?: continue
                val endMinutes = endParts[0].toIntOrNull()?.times(60)?.plus(endParts[1].toIntOrNull() ?: 0) ?: continue
                
                val timeMatches = if (startMinutes <= endMinutes) {
                    currentTimeMinutes >= startMinutes && currentTimeMinutes < endMinutes
                } else {
                    currentTimeMinutes >= startMinutes || currentTimeMinutes < endMinutes
                }
                
                if (timeMatches) {
                    return true
                }
            }
        } catch (e: Exception) {
            // Ignore
        }
        return false
    }

    private fun isBufferTime(now: Long, bufferMs: Long): Boolean {
    
        for ((index, window) in bufferWindows.withIndex()) {
            
            if (now >= window.first && now < window.second) {
                return true
            }
        }
        
        val result = isBlockedByCalendarProvider(now, bufferMs, checkBuffer = true, checkEvent = false)
        return result
    }

    private fun isEventTime(now: Long, bufferMs: Long): Boolean {
        
        for ((index, window) in eventWindows.withIndex()) {
            
            if (now >= window.first && now <= window.second) {
                return true
            }
        }
        
        val result = isBlockedByCalendarProvider(now, bufferMs, checkBuffer = false, checkEvent = true)
        return result
    }
    
    private fun parseDateTime(dateTimeStr: String): Long? {
        return try {
            if (dateTimeStr.contains("T")) {
                val formatter = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    java.time.OffsetDateTime.parse(dateTimeStr).toInstant().toEpochMilli()
                } else {
                    val sdf = java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssXXX", java.util.Locale.US)
                    sdf.parse(dateTimeStr)?.time
                }
                formatter
            } else {
                val parts = dateTimeStr.split("-")
                val cal = java.util.Calendar.getInstance()
                cal.set(parts[0].toInt(), parts[1].toInt() - 1, parts[2].toInt(), 0, 0, 0)
                cal.set(java.util.Calendar.MILLISECOND, 0)
                cal.timeInMillis
            }
        } catch (e: Exception) {
            null
        }
    }
    
    private fun isBlockedByCalendarProvider(now: Long, bufferMs: Long, checkBuffer: Boolean, checkEvent: Boolean): Boolean {
        if (androidx.core.content.ContextCompat.checkSelfPermission(this, android.Manifest.permission.READ_CALENDAR) != PackageManager.PERMISSION_GRANTED) {
            return false
        }

        try {
            val projection = arrayOf(
                android.provider.CalendarContract.Instances.EVENT_ID,
                android.provider.CalendarContract.Instances.TITLE,
                android.provider.CalendarContract.Instances.BEGIN,
                android.provider.CalendarContract.Instances.END
            )
            
            val rangeStart = now - 86400000
            val rangeEnd = now + bufferMs + 86400000
            
            val builder = android.provider.CalendarContract.Instances.CONTENT_URI.buildUpon()
            android.content.ContentUris.appendId(builder, rangeStart)
            android.content.ContentUris.appendId(builder, rangeEnd)
            
            val selection = "${android.provider.CalendarContract.Instances.VISIBLE} = 1"
            
            val cursor = contentResolver.query(
                builder.build(),
                projection,
                selection,
                null,
                "${android.provider.CalendarContract.Instances.BEGIN} ASC"
            )
            
            cursor?.use {
                val beginIdx = it.getColumnIndex(android.provider.CalendarContract.Instances.BEGIN)
                val endIdx = it.getColumnIndex(android.provider.CalendarContract.Instances.END)
                
                while (it.moveToNext()) {
                    val eventStart = it.getLong(beginIdx)
                    val eventEnd = it.getLong(endIdx)
                    
                    if (checkEvent && now >= eventStart && now <= eventEnd) {
                        return true
                    }
                    
                    if (checkBuffer && bufferMs > 0) {
                        val bufferStart = eventStart - bufferMs
                        if (now >= bufferStart && now < eventStart) {
                            return true
                        }
                    }
                }
            }
        } catch (e: Exception) {
        }
        
        return false
    }

    private fun blockApp(packageName: String) {
        try {
            val pm = packageManager
            val appName = try {
                val appInfo = pm.getApplicationInfo(packageName, 0)
                pm.getApplicationLabel(appInfo).toString()
            } catch (e: Exception) {
                packageName
            }
            
            val homePerformed = performGlobalAction(GLOBAL_ACTION_HOME)
            
            if (!homePerformed) {
                val homeIntent = Intent(Intent.ACTION_MAIN).apply {
                    addCategory(Intent.CATEGORY_HOME)
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                }
                startActivity(homeIntent)
            }
            
            showBlockedNotification(packageName, appName)
            
            handler.post {
                Toast.makeText(
                    this,
                    "🚫 $appName is blocked",
                    Toast.LENGTH_SHORT
                ).show()
            }
            
            handler.postDelayed({
                currentPackage = ""
            }, 300)
            
        } catch (e: Exception) {
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Blocked Apps Alerts",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Notifications when you try to open a blocked app"
                setShowBadge(true)
            }
            notificationManager.createNotificationChannel(channel)
            
            val statusChannel = NotificationChannel(
                STATUS_CHANNEL_ID,
                "Helper Status",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Persistent notification showing currently blocked apps"
                setShowBadge(false)
            }
            notificationManager.createNotificationChannel(statusChannel)
        }
    }

    private fun showBlockedNotification(packageName: String, appName: String) {
        val notificationId = packageName.hashCode()
        
        notificationManager.cancel(notificationId)

        val openAppIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("openTab", "blocker")
        }
        val openAppPendingIntent = PendingIntent.getActivity(
            this,
            notificationId,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val unblockIntent = Intent("com.nots1ick.BreakTheLoop.UNBLOCK_APP").apply {
            setPackage(this@AppBlockerAccessibilityService.packageName)
            putExtra("packageName", packageName)
        }
        val unblockPendingIntent = PendingIntent.getBroadcast(
            this,
            notificationId + 1000,
            unblockIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        
        val notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_delete)
            .setContentTitle("🚫 $appName is Blocked")
            .setContentText("Tap to manage blocked apps")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setOngoing(true)
            .setAutoCancel(false)
            .setOnlyAlertOnce(false)
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setContentIntent(openAppPendingIntent)
            .addAction(
                android.R.drawable.ic_menu_close_clear_cancel,
                "Unblock $appName",
                unblockPendingIntent
            )
            .build()
        
        notificationManager.notify(notificationId, notification)
        blockedNotifications[packageName] = notificationId
    }

    fun clearNotification(packageName: String) {
        val notificationId = blockedNotifications[packageName]
        if (notificationId != null) {
            notificationManager.cancel(notificationId)
            blockedNotifications.remove(packageName)
        }
    }

    fun clearAllNotifications() {
        blockedNotifications.forEach { (_, notificationId) ->
            notificationManager.cancel(notificationId)
        }
        blockedNotifications.clear()
    }

    override fun onInterrupt() {
    }

    override fun onDestroy() {
        super.onDestroy()
        try {
            sharedPreferences.unregisterOnSharedPreferenceChangeListener(prefListener)
        } catch (e: Exception) {
        }
        try {
            unregisterReceiver(updateReceiver)
        } catch (e: Exception) {
        }
        try {
            unregisterReceiver(calendarUpdateReceiver)
        } catch (e: Exception) {
        }
        clearAllNotifications()
        stopForegroundCheck()
        Toast.makeText(this, "App Blocker Stopped", Toast.LENGTH_SHORT).show()
    }

    @Synchronized
    private fun updateBlockingWindows() {
        try {
            
            bufferWindows.clear()
            eventWindows.clear()
            
            val blockingBufferMs = sharedPreferences.getLong("blocking_buffer_ms", 0L)
            
            val cachePrefs = getSharedPreferences("CalendarCache", Context.MODE_PRIVATE)
            val year = java.util.Calendar.getInstance().get(java.util.Calendar.YEAR)
            val cacheKey = "calendar_events_year_$year"
            val cachedJson = cachePrefs.getString(cacheKey, null)
            
            if (cachedJson == null) {
                return
            }
            
            val json = org.json.JSONObject(cachedJson)
            val items = json.optJSONArray("items")
            
            if (items == null) {
                return
            }
            
            for (i in 0 until items.length()) {
                val event = items.optJSONObject(i) ?: continue
                val eventTitle = event.optString("summary", "No title")
                val startObj = event.optJSONObject("start") ?: continue
                val endObj = event.optJSONObject("end") ?: continue
                
                var startTimeStr = startObj.optString("dateTime")
                if (startTimeStr.isEmpty()) startTimeStr = startObj.optString("date")
                
                var endTimeStr = endObj.optString("dateTime")
                if (endTimeStr.isEmpty()) endTimeStr = endObj.optString("date")
                
                if (startTimeStr.isEmpty()) {
                    continue
                }
                
                val startTime = parseDateTime(startTimeStr)
                val endTime = parseDateTime(endTimeStr)
                
                if (startTime == null || endTime == null) {
                    continue
                }
                
                eventWindows.add(Pair(startTime, endTime))
                
                if (blockingBufferMs > 0) {
                    val bufferStart = startTime - blockingBufferMs
                    bufferWindows.add(Pair(bufferStart, startTime))
                }
            }
            
        } catch (e: Exception) {
            // ignore
        }
    }

    private fun updatePersistentNotification() {
        try {
            val blockedApps = sharedPreferences.getStringSet("blocked_apps", mutableSetOf()) ?: mutableSetOf()
            val eventBlockedApps = sharedPreferences.getStringSet("event_blocked_apps", mutableSetOf()) ?: mutableSetOf()
            
            val allBlocked = mutableSetOf<String>()
            allBlocked.addAll(blockedApps)
            allBlocked.addAll(eventBlockedApps)
            
            if (allBlocked.isEmpty()) {
                notificationManager.cancel(PERSISTENT_NOTIFICATION_ID)
                return
            }

            val pm = packageManager
            val appNames = allBlocked.mapNotNull { packageName ->
                try {
                    val appInfo = pm.getApplicationInfo(packageName, 0)
                    pm.getApplicationLabel(appInfo).toString()
                } catch (e: Exception) {
                    null
                }
            }.sorted().joinToString(", ")

            val notification = NotificationCompat.Builder(this, STATUS_CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
                .setContentTitle("Active App Blocks")
                .setContentText(appNames)
                .setStyle(NotificationCompat.BigTextStyle().bigText(appNames))
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .build()
            
            notificationManager.notify(PERSISTENT_NOTIFICATION_ID, notification)
        } catch (e: Exception) {
            //ignore
        }
    }
}
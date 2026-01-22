package com.nots1ick.BreakTheLoop

import android.app.AppOpsManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.usage.UsageStats
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationCompat
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.util.*
import android.content.ComponentName
import android.os.Bundle
import android.net.Uri
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.util.Base64
import java.io.ByteArrayOutputStream

class AppBlockerModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
    
    private val context: ReactApplicationContext = reactContext
    private val sharedPreferences = reactContext.getSharedPreferences("AppBlocker", Context.MODE_PRIVATE)
    private val notificationManager = reactContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    private val STATUS_CHANNEL_ID = "app_blocker_status"
    private val PERSISTENT_NOTIFICATION_ID = 99999

    init {
        createNotificationChannel()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                STATUS_CHANNEL_ID,
                "Blocked Apps Status",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Shows currently blocked apps"
                setShowBadge(false)
            }
            notificationManager.createNotificationChannel(channel)
        }
    }
    
    override fun getName(): String {
        return "AppBlocker"
    }

    @ReactMethod
    fun hasUsageStatsPermission(promise: Promise) {
        try {
            val granted = checkUsageStatsPermission()
            promise.resolve(granted)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }
    
    @ReactMethod
    fun requestUsageStatsPermission(promise: Promise) {
        try {
            val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
            if (context.currentActivity != null) {
                context.currentActivity!!.startActivity(intent)
            } else {
                intent.flags = Intent.FLAG_ACTIVITY_NEW_TASK
                context.startActivity(intent)
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }
    
    @ReactMethod
    fun hasAccessibilityPermission(promise: Promise) {
        try {
            val granted = isAccessibilityServiceEnabled()
            promise.resolve(granted)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun requestAccessibilityPermission(promise: Promise) {
        try {
            val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
            
            val componentName = ComponentName(context, AppBlockerAccessibilityService::class.java)
            val bundle = Bundle()
            bundle.putString(":settings:fragment_args_key", componentName.flattenToString())
            intent.putExtra(":settings:show_fragment_args", bundle)
            
            if (context.currentActivity != null) {
                context.currentActivity!!.startActivity(intent)
            } else {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent)
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun hasCalendarPermission(promise: Promise) {
        try {
            val hasPermission = androidx.core.content.ContextCompat.checkSelfPermission(
                context,
                android.Manifest.permission.READ_CALENDAR
            ) == PackageManager.PERMISSION_GRANTED
            promise.resolve(hasPermission)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun requestCalendarPermission(promise: Promise) {
        try {
            promise.resolve(false)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }
    
    private fun getAppIconBase64(packageName: String): String {
        try {
            val pm = context.packageManager
            val drawable = pm.getApplicationIcon(packageName)
            
            val bitmap = if (drawable is BitmapDrawable) {
                if (drawable.bitmap != null) {
                    drawable.bitmap
                } else {
                    Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888)
                }
            } else {
                val bitmap = Bitmap.createBitmap(
                    if(drawable.intrinsicWidth > 0) drawable.intrinsicWidth else 1, 
                    if(drawable.intrinsicHeight > 0) drawable.intrinsicHeight else 1, 
                    Bitmap.Config.ARGB_8888
                )
                val canvas = Canvas(bitmap)
                drawable.setBounds(0, 0, canvas.width, canvas.height)
                drawable.draw(canvas)
                bitmap
            }
            
            val resized = Bitmap.createScaledBitmap(bitmap, 100, 100, false)
            val outputStream = ByteArrayOutputStream()
            resized.compress(Bitmap.CompressFormat.PNG, 100, outputStream)
            return Base64.encodeToString(outputStream.toByteArray(), Base64.NO_WRAP)
        } catch (e: Exception) {
            return ""
        }
    }

    @ReactMethod
    fun getInstalledApps(promise: Promise) {
        try {
            val pm = context.packageManager
            val apps = WritableNativeArray()
            
            val packages = pm.getInstalledApplications(PackageManager.GET_META_DATA)
            
            val launcherIntent = Intent(Intent.ACTION_MAIN)
            launcherIntent.addCategory(Intent.CATEGORY_HOME)
            val launcherPackages = pm.queryIntentActivities(launcherIntent, 0)
                .map { it.activityInfo.packageName }
            
            val systemPackagesToExclude = setOf(
                "android",
                "com.android.systemui",
                "com.google.android.gms",
                "com.google.android.gsf",
                "com.google.android.apps.restore",
                "com.android.samsung.batteryusage",
                "com.google.audio.hearing.visualization.accessibility.scribe",
                "com.google.android.apps.messaging",
                "com.google.android.apps.maps",
                "com.google.android.apps.photos",
                "com.android.traceur",
            )
            
            for (app in packages) {
                val packageName = app.packageName
                val appName = pm.getApplicationLabel(app).toString()
                
                if (packageName == context.packageName) {
                    continue
                }
                
                if (launcherPackages.contains(packageName)) {
                    continue
                }
                
                if (systemPackagesToExclude.any { packageName.startsWith(it) }) {
                    continue
                }

                if (packageName.contains("com.samsung") || packageName.contains("com.sec")) {
                    continue
                }
                
                val launchIntent = pm.getLaunchIntentForPackage(packageName)
                if (launchIntent == null) {
                    continue
                }
                
                val appInfo = WritableNativeMap()
                appInfo.putString("packageName", packageName)
                appInfo.putString("label", appName)
                
                 val icon = getAppIconBase64(packageName)
                 if (icon.isNotEmpty()) {
                     appInfo.putString("icon", icon)
                 }

                apps.pushMap(appInfo)
            }
            
            promise.resolve(apps)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }
    
    @ReactMethod
    fun getAppUsageStats(startTime: Double, endTime: Double, promise: Promise) {
        try {
            if (!checkUsageStatsPermission()) {
                promise.reject("PERMISSION_DENIED", "Usage stats permission not granted")
                return
            }
            
            val usageStatsManager = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
            val stats = usageStatsManager.queryUsageStats(
                UsageStatsManager.INTERVAL_DAILY,
                startTime.toLong(),
                endTime.toLong()
            )
            
            val result = WritableNativeArray()
            val pm = context.packageManager
            
            for (stat in stats) {
                if (stat.totalTimeInForeground > 0) {
                    val usageInfo = WritableNativeMap()
                    usageInfo.putString("packageName", stat.packageName)
                    
                    try {
                        val appInfo = pm.getApplicationInfo(stat.packageName, 0)
                        usageInfo.putString("label", pm.getApplicationLabel(appInfo).toString())
                    } catch (e: PackageManager.NameNotFoundException) {
                        usageInfo.putString("label", stat.packageName)
                    }
                    
                    usageInfo.putDouble("totalTimeInForeground", stat.totalTimeInForeground.toDouble())
                    usageInfo.putDouble("lastTimeUsed", stat.lastTimeUsed.toDouble())
                    usageInfo.putDouble("firstTimeStamp", stat.firstTimeStamp.toDouble())
                    
                    result.pushMap(usageInfo)
                }
            }
            
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }
    
    @ReactMethod
    fun blockApp(packageName: String, promise: Promise) {
        try {
            val blockedApps = getBlockedApps()
            if (!blockedApps.contains(packageName)) {
                blockedApps.add(packageName)
                saveBlockedApps(blockedApps)
            }
            promise.resolve(true)
        } catch (e: Exception) {
            android.util.Log.e("AppBlockerModule", "Error blocking app", e)
            promise.reject("ERROR", e.message)
        }
    }
    
    @ReactMethod
    fun unblockApp(packageName: String, promise: Promise) {
        try {
            val blockedApps = getBlockedApps()
            blockedApps.remove(packageName)
            saveBlockedApps(blockedApps)
            
            clearNotificationForApp(packageName)
            
            promise.resolve(true)
        } catch (e: Exception) {
            android.util.Log.e("AppBlockerModule", "Error unblocking app", e)
            promise.reject("ERROR", e.message)
        }
    }
    
    @ReactMethod
    fun getBlockedApps(promise: Promise) {
        try {
            val blockedApps = getBlockedApps()
            val result = WritableNativeArray()
            
            for (packageName in blockedApps) {
                result.pushString(packageName)
            }
            
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }
    
    @ReactMethod
    fun isAppBlocked(packageName: String, promise: Promise) {
        try {
            val blockedApps = getBlockedApps()
            promise.resolve(blockedApps.contains(packageName))
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun blockAppDuringEvent(packageName: String, promise: Promise) {
        try {
            val blockedApps = getEventBlockedApps()
            if (!blockedApps.contains(packageName)) {
                blockedApps.add(packageName)
                saveEventBlockedApps(blockedApps)
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun unblockAppDuringEvent(packageName: String, promise: Promise) {
        try {
            val blockedApps = getEventBlockedApps()
            blockedApps.remove(packageName)
            saveEventBlockedApps(blockedApps)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun getEventBlockedApps(promise: Promise) {
         try {
            val blockedApps = getEventBlockedApps()
            val result = WritableNativeArray()
            for (p in blockedApps) result.pushString(p)
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun isAppBlockedDuringEvent(packageName: String, promise: Promise) {
        try {
            val blockedApps = getEventBlockedApps()
            promise.resolve(blockedApps.contains(packageName))
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun getTodayAppUsage(packageName: String, promise: Promise) {
        try {
            if (!checkUsageStatsPermission()) {
                promise.reject("PERMISSION_DENIED", "Usage stats permission not granted")
                return
            }
            
            val calendar = Calendar.getInstance()
            calendar.set(Calendar.HOUR_OF_DAY, 0)
            calendar.set(Calendar.MINUTE, 0)
            calendar.set(Calendar.SECOND, 0)
            calendar.set(Calendar.MILLISECOND, 0)
            val startTime = calendar.timeInMillis
            val endTime = System.currentTimeMillis()
            
            val usageStatsManager = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
            val stats = usageStatsManager.queryUsageStats(
                UsageStatsManager.INTERVAL_DAILY,
                startTime,
                endTime
            )
            
            var totalTime = 0L
            for (stat in stats) {
                if (stat.packageName == packageName) {
                    totalTime += stat.totalTimeInForeground
                }
            }
            
            promise.resolve(totalTime.toDouble())
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }
    
    private fun checkUsageStatsPermission(): Boolean {
        try {
            val appOpsManager = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
            val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                appOpsManager.unsafeCheckOpNoThrow(
                    AppOpsManager.OPSTR_GET_USAGE_STATS,
                    android.os.Process.myUid(),
                    context.packageName
                )
            } else {
                appOpsManager.checkOpNoThrow(
                    AppOpsManager.OPSTR_GET_USAGE_STATS,
                    android.os.Process.myUid(),
                    context.packageName
                )
            }
            return mode == AppOpsManager.MODE_ALLOWED
        } catch (e: Exception) {
            return false
        }
    }
    
    private fun isAccessibilityServiceEnabled(): Boolean {
        try {
            val expectedComponentName = "${context.packageName}/${AppBlockerAccessibilityService::class.java.name}"
            val enabledServicesSetting = Settings.Secure.getString(
                context.contentResolver,
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
            ) ?: return false
            
            return enabledServicesSetting.split(":").any { it.equals(expectedComponentName, ignoreCase = true) }
        } catch (e: Exception) {
            return false
        }
    }
    
    private fun getBlockedApps(): MutableSet<String> {
        return sharedPreferences.getStringSet("blocked_apps", mutableSetOf())?.toMutableSet() ?: mutableSetOf()
    }
    
    private fun saveBlockedApps(apps: MutableSet<String>) {
        sharedPreferences.edit()
            .putStringSet("blocked_apps", apps)
            .apply()
        
        sendEvent("onBlockedAppsChanged", null)
        
        val intent = Intent("com.nots1ick.BreakTheLoop.UPDATE_BLOCKED_APPS")
        intent.setPackage(context.packageName)
        context.sendBroadcast(intent)
    }

    private fun getEventBlockedApps(): MutableSet<String> {
        return sharedPreferences.getStringSet("event_blocked_apps", mutableSetOf())?.toMutableSet() ?: mutableSetOf()
    }

    private fun saveEventBlockedApps(apps: MutableSet<String>) {
        sharedPreferences.edit()
            .putStringSet("event_blocked_apps", apps)
            .apply()
        
        sendEvent("onBlockedAppsChanged", null)
        
        val intent = Intent("com.nots1ick.BreakTheLoop.UPDATE_BLOCKED_APPS")
        intent.setPackage(context.packageName)
        context.sendBroadcast(intent)
    }
    
    private fun sendEvent(eventName: String, params: WritableMap?) {
        context
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }
    
    private fun clearNotificationForApp(packageName: String) {
        try {
            val notificationManager = context.getSystemService(Context.NOTIFICATION_SERVICE) as android.app.NotificationManager
            val notificationId = packageName.hashCode()
            notificationManager.cancel(notificationId)
        } catch (e: Exception) {
            android.util.Log.e("AppBlockerModule", "Error clearing notification", e)
        }
    }

    @ReactMethod
    fun updateBlockedAppsNotification(promise: Promise) {
        try {
            val blockedApps = getBlockedApps()
            val eventBlockedApps = getEventBlockedApps()
            
            val allBlocked = mutableSetOf<String>()
            allBlocked.addAll(blockedApps)
            allBlocked.addAll(eventBlockedApps)
            
            if (allBlocked.isEmpty()) {
                notificationManager.cancel(PERSISTENT_NOTIFICATION_ID)
                promise.resolve(true)
                return
            }

            val pm = context.packageManager
            val appNames = allBlocked.mapNotNull { packageName ->
                try {
                    val appInfo = pm.getApplicationInfo(packageName, 0)
                    pm.getApplicationLabel(appInfo).toString()
                } catch (e: Exception) {
                    null
                }
            }.sorted().joinToString(", ")

            val openAppIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("openTab", "blocker")
            }
            val openAppPendingIntent = PendingIntent.getActivity(
                context,
                0,
                openAppIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val unblockAllIntent = Intent("com.nots1ick.BreakTheLoop.UNBLOCK_ALL").apply {
                setPackage(context.packageName)
            }
            val unblockAllPendingIntent = PendingIntent.getBroadcast(
                context,
                1,
                unblockAllIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val notification = NotificationCompat.Builder(context, STATUS_CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
                .setContentTitle("Active App Blocks (${allBlocked.size})")
                .setContentText(appNames)
                .setStyle(NotificationCompat.BigTextStyle().bigText(appNames))
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(openAppPendingIntent)
                .addAction(
                    android.R.drawable.ic_menu_close_clear_cancel,
                    "Unblock All",
                    unblockAllPendingIntent
                )
                .build()
            
            notificationManager.notify(PERSISTENT_NOTIFICATION_ID, notification)
            promise.resolve(true)
        } catch (e: Exception) {
            android.util.Log.e("AppBlockerModule", "Error updating notification", e)
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun unblockAllApps(promise: Promise) {
        try {
            sharedPreferences.edit()
                .putStringSet("blocked_apps", mutableSetOf())
                .putStringSet("event_blocked_apps", mutableSetOf())
                .apply()
            
            notificationManager.cancel(PERSISTENT_NOTIFICATION_ID)
            sendEvent("onBlockedAppsChanged", null)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun setBlockingBuffer(bufferMs: Double, promise: Promise) {
        try {
            sharedPreferences.edit()
                .putLong("blocking_buffer_ms", bufferMs.toLong())
                .apply()
            
            android.util.Log.d("AppBlockerModule", "Blocking buffer set to ${bufferMs.toLong() / 60000} minutes")
            
            val intent = Intent("com.nots1ick.BreakTheLoop.UPDATE_BLOCKED_APPS")
            intent.setPackage(context.packageName)
            context.sendBroadcast(intent)
            
            promise.resolve(true)
        } catch (e: Exception) {
            android.util.Log.e("AppBlockerModule", "Error setting blocking buffer", e)
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun getBlockingBuffer(promise: Promise) {
        try {
            val bufferMs = sharedPreferences.getLong("blocking_buffer_ms", 0L)
            promise.resolve(bufferMs.toDouble())
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun requestBatteryOptimizationDisable(promise: Promise) {
        try {
            val packageName = context.packageName
            val pm = context.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
            
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                if (!pm.isIgnoringBatteryOptimizations(packageName)) {
                    val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS)
                    intent.data = android.net.Uri.parse("package:$packageName")
                    
                    if (context.currentActivity != null) {
                        context.currentActivity!!.startActivity(intent)
                    } else {
                        intent.flags = Intent.FLAG_ACTIVITY_NEW_TASK
                        context.startActivity(intent)
                    }
                    promise.resolve(true)
                } else {
                    promise.resolve(false)
                }
            } else {
                promise.resolve(false)
            }
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun isBatteryOptimizationDisabled(promise: Promise) {
        try {
            val packageName = context.packageName
            val pm = context.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
            
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val isIgnoring = pm.isIgnoringBatteryOptimizations(packageName)
                promise.resolve(isIgnoring)
            } else {
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun setRoutines(routinesJson: String, promise: Promise) {
        try {
            sharedPreferences.edit()
                .putString("routines", routinesJson)
                .apply()

            val intent = Intent("com.nots1ick.BreakTheLoop.UPDATE_BLOCKED_APPS")
            intent.setPackage(context.packageName)
            context.sendBroadcast(intent)
            
            promise.resolve(true)
        } catch (e: Exception) {
            android.util.Log.e("AppBlockerModule", "Error setting routines", e)
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun getRoutines(promise: Promise) {
        try {
            val routinesJson = sharedPreferences.getString("routines", "[]") ?: "[]"
            promise.resolve(routinesJson)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }
}
package com.nots1ick.BreakTheLoop

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.app.NotificationManager

class UnblockAllReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
        if (context == null) return
        
        val sharedPreferences = context.getSharedPreferences("AppBlocker", Context.MODE_PRIVATE)
        val notificationManager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        
        when (intent?.action) {
            "com.nots1ick.BreakTheLoop.UNBLOCK_ALL" -> {
                sharedPreferences.edit()
                    .putStringSet("blocked_apps", mutableSetOf())
                    .apply()
                
                notificationManager.cancel(99999)
                
                android.util.Log.d("UnblockReceiver", "All apps unblocked")
            }
            
            "com.nots1ick.BreakTheLoop.UNBLOCK_APP" -> {
                val packageName = intent.getStringExtra("packageName") ?: return
                
                val blockedApps = sharedPreferences.getStringSet("blocked_apps", mutableSetOf())?.toMutableSet() ?: mutableSetOf()
                blockedApps.remove(packageName)
                
                sharedPreferences.edit()
                    .putStringSet("blocked_apps", blockedApps)
                    .apply()
                
                notificationManager.cancel(packageName.hashCode())
                
                android.util.Log.d("UnblockReceiver", "Unblocked app: $packageName")
            }
        }
    }
}

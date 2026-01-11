package com.nots1ick.BreakTheLoop

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

class BootReceiver : BroadcastReceiver() {
    
    companion object {
        private const val TAG = "BootReceiver"
    }
    
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
            Log.d(TAG, "Device boot completed, starting CalendarSyncService...")
            
            try {
                CalendarSyncService.start(context)
                Log.d(TAG, "CalendarSyncService started on boot")
            } catch (e: Exception) {
                Log.e(TAG, "Failed to start CalendarSyncService on boot", e)
            }
        }
    }
}

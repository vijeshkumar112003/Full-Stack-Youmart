package expo.modules.whatsappotp

import android.app.Activity
import android.app.PendingIntent
import android.os.Build
import android.os.Bundle

// WhatsApp opens this (invisible) screen with the login code. Only codes really sent by WhatsApp are
// accepted: the PendingIntent it passes back must have been created by a WhatsApp app.
class OtpCodeReceiverActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    try {
      val pi: PendingIntent? = if (Build.VERSION.SDK_INT >= 33) {
        intent.getParcelableExtra("_ci_", PendingIntent::class.java)
      } else {
        @Suppress("DEPRECATION") intent.getParcelableExtra("_ci_")
      }
      val creator = pi?.creatorPackage
      val code = intent.getStringExtra("code")
      if (creator != null && creator in WhatsappOtpModule.WHATSAPP_PACKAGES && !code.isNullOrBlank()) {
        WhatsappOtpModule.deliver(code)
        // Bring YouMart to the front (one-tap: the shopper is in WhatsApp).
        packageManager.getLaunchIntentForPackage(packageName)?.let { launch ->
          launch.addFlags(android.content.Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
          startActivity(launch)
        }
      }
    } catch (_: Exception) {
      // Never crash on a malformed intent.
    }
    finish()
  }
}

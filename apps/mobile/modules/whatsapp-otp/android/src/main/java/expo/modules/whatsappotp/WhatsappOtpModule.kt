package expo.modules.whatsappotp

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.nio.charset.StandardCharsets
import java.security.MessageDigest

// WhatsApp zero-tap / one-tap OTP (Meta's "authentication templates"): before the code is sent we
// "handshake" with WhatsApp; when the code arrives WhatsApp hands it to OtpCodeReceiverActivity,
// which passes it here and on to JS (the OTP screen fills it in and logs in).
class WhatsappOtpModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("WhatsappOtp")
    Events("onCode")

    OnCreate { instance = this@WhatsappOtpModule }
    OnDestroy { if (instance === this@WhatsappOtpModule) instance = null }

    /** Tell WhatsApp (and WhatsApp Business) this app is waiting for a code. Call just before requesting it. */
    Function("startHandshake") {
      val context = appContext.reactContext ?: return@Function false
      pendingCode = null
      for (pkg in WHATSAPP_PACKAGES) {
        val pi = PendingIntent.getActivity(context, 0, Intent(), PendingIntent.FLAG_IMMUTABLE)
        val intent = Intent(OTP_REQUESTED).setPackage(pkg)
        intent.putExtras(Bundle().apply { putParcelable("_ci_", pi) })
        context.sendBroadcast(intent)
      }
      true
    }

    /** A code that arrived while the screen wasn't listening (taken once). */
    Function("takePendingCode") {
      val code = pendingCode
      pendingCode = null
      code
    }

    /** This build's 11-character app signature hash (goes into the WhatsApp template). */
    Function("signatureHashes") {
      val context = appContext.reactContext ?: return@Function emptyList<String>()
      signatureHashes(context)
    }
  }

  companion object {
    const val OTP_REQUESTED = "com.whatsapp.otp.OTP_REQUESTED"
    val WHATSAPP_PACKAGES = listOf("com.whatsapp", "com.whatsapp.w4b")
    @Volatile var instance: WhatsappOtpModule? = null
    @Volatile var pendingCode: String? = null

    fun deliver(code: String) {
      pendingCode = code
      instance?.sendEvent("onCode", mapOf("code" to code))
    }

    @Suppress("DEPRECATION")
    fun signatureHashes(context: Context): List<String> {
      val pkg = context.packageName
      val pm = context.packageManager
      val signatures = if (Build.VERSION.SDK_INT >= 28) {
        val info = pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES)
        val signing = info.signingInfo ?: return emptyList()
        if (signing.hasMultipleSigners()) signing.apkContentsSigners else signing.signingCertificateHistory
      } else {
        pm.getPackageInfo(pkg, PackageManager.GET_SIGNATURES).signatures
      } ?: return emptyList()
      return signatures.map { sig ->
        val digest = MessageDigest.getInstance("SHA-256")
        digest.update("$pkg ${sig.toCharsString()}".toByteArray(StandardCharsets.UTF_8))
        val hash = digest.digest().copyOfRange(0, 9)
        Base64.encodeToString(hash, Base64.NO_PADDING or Base64.NO_WRAP).substring(0, 11)
      }.distinct()
    }
  }
}

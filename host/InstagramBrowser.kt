import android.app.Activity
import android.content.ActivityNotFoundException
import android.net.Uri
import androidx.browser.customtabs.CustomTabsClient
import androidx.browser.customtabs.CustomTabsIntent

// Call from the host on the UI thread after the checks in README.md.
// Resolve an actual browser provider so an app link cannot take over the launch.
object InstagramBrowser {
    fun present(activity: Activity, destination: String): Boolean {
        if (destination != "https://www.instagram.com/reels/" &&
            destination != "https://www.instagram.com/explore/") return false
        if (activity.isFinishing || activity.isDestroyed) return false
        return try {
            val browser = CustomTabsClient.getPackageName(activity, null) ?: return false
            val tab = CustomTabsIntent.Builder().setShowTitle(true).build()
            tab.intent.setPackage(browser)
            tab.launchUrl(activity, Uri.parse(destination))
            true
        } catch (_: ActivityNotFoundException) {
            false
        } catch (_: SecurityException) {
            false
        }
    }
}

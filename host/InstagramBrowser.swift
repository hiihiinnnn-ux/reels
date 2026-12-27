import UIKit
import SafariServices

// Call from the host on the main thread. The caller owns the service and
// navigation checks described in README.md. No WebView scripts or app headers.
@MainActor
enum InstagramBrowser {
    static func present(_ destination: String, from parent: UIViewController) -> Bool {
        guard destination == "https://www.instagram.com/reels/" ||
                destination == "https://www.instagram.com/explore/",
              let url = URL(string: destination),
              parent.viewIfLoaded?.window != nil,
              parent.presentedViewController == nil else { return false }
        let browser = SFSafariViewController(url: url)
        browser.dismissButtonStyle = .close
        browser.preferredBarTintColor = UIColor(red: 0.09, green: 0.094, blue: 0.12, alpha: 1)
        browser.preferredControlTintColor = UIColor(red: 0.71, green: 0.75, blue: 1, alpha: 1)
        browser.modalPresentationStyle = .fullScreen
        parent.present(browser, animated: true)
        return true
    }
}

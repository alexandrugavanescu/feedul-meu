import SwiftUI
import WebKit

/// Ține browserul cu instagram.com și scriptul care îl curăță.
final class WebController: NSObject, ObservableObject {
    static let base = "https://www.instagram.com"

    let webView: WKWebView
    /// Pagina curentă din Instagram (ex. "/", "/direct/inbox/"), raportată de script.
    @Published private(set) var currentPath = "/"

    private let contentController: WKUserContentController
    private let filterSource: String
    private var appliedSettings: String?

    override init() {
        filterSource = Bundle.main.url(forResource: "filter", withExtension: "js")
            .flatMap { try? String(contentsOf: $0, encoding: .utf8) } ?? ""

        let controller = WKUserContentController()
        contentController = controller

        let config = WKWebViewConfiguration()
        config.userContentController = controller
        config.websiteDataStore = .default()             // păstrează logarea
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = .all  // fără autoplay
        config.applicationNameForUserAgent = "Version/18.0 Mobile/15E148 Safari/604.1"

        webView = WKWebView(frame: .zero, configuration: config)
        super.init()

        contentController.add(WeakMessageHandler(self), name: "fm")
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.isOpaque = false
        webView.backgroundColor = .clear

        let refresh = UIRefreshControl()
        refresh.addTarget(self, action: #selector(pullToRefresh(_:)), for: .valueChanged)
        webView.scrollView.refreshControl = refresh
    }

    /// Aplică setările. Reîncarcă pagina doar dacă s-a schimbat ceva.
    func apply(options: FilterOptions, limitReached: Bool) {
        let payload: [String: Bool] = [
            "followingOnly": options.followingOnly,
            "blockReels": options.blockReels,
            "blockExplore": options.blockExplore,
            "hideAds": options.hideAds,
            "hideSuggested": options.hideSuggested,
            "blockStories": options.blockStories,
            "messagesOnly": options.messagesOnly,
            "limitReached": limitReached,
        ]
        let json = (try? JSONSerialization.data(withJSONObject: payload, options: [.sortedKeys]))
            .flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
        guard json != appliedSettings else { return }
        appliedSettings = json

        contentController.removeAllUserScripts()
        contentController.addUserScript(WKUserScript(
            source: "window.__FM_SETTINGS = \(json);",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        contentController.addUserScript(WKUserScript(
            source: filterSource,
            injectionTime: .atDocumentStart, forMainFrameOnly: true))

        let path: String
        if limitReached || options.messagesOnly {
            path = "/direct/inbox/"
        } else if options.followingOnly {
            path = "/?variant=following"
        } else {
            path = "/"
        }
        if let url = URL(string: Self.base + path) {
            webView.load(URLRequest(url: url))
        }
    }

    @objc private func pullToRefresh(_ sender: UIRefreshControl) {
        webView.reload()
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { sender.endRefreshing() }
    }

    /// Domeniile pe care le lăsăm în aplicație (Instagram și logarea prin Meta/Facebook).
    static func isInstagramHost(_ host: String?) -> Bool {
        guard let host = host?.lowercased() else { return false }
        let allowed = ["instagram.com", "cdninstagram.com", "facebook.com", "fbcdn.net", "fbsbx.com", "meta.com"]
        return allowed.contains { host == $0 || host.hasSuffix("." + $0) }
    }
}

extension WebController: WKNavigationDelegate {
    func webView(_ webView: WKWebView,
                 decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        switch url.scheme?.lowercased() ?? "" {
        case "http", "https":
            let isMainFrame = navigationAction.targetFrame?.isMainFrame ?? true
            if isMainFrame && !Self.isInstagramHost(url.host) {
                // Linkurile externe se deschid în Safari, nu aici.
                UIApplication.shared.open(url)
                decisionHandler(.cancel)
            } else {
                decisionHandler(.allow)
            }
        case "about", "blob", "data", "javascript":
            decisionHandler(.allow)
        case "mailto", "tel", "sms":
            UIApplication.shared.open(url)
            decisionHandler(.cancel)
        default:
            // instagram://, itms-apps:// etc.: nu te trimitem în aplicația Instagram sau în App Store.
            decisionHandler(.cancel)
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.scrollView.refreshControl?.endRefreshing()
    }
}

extension WebController: WKUIDelegate {
    // Linkurile care cer o fereastră nouă (target=_blank).
    func webView(_ webView: WKWebView,
                 createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction,
                 windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url {
            if Self.isInstagramHost(url.host) {
                webView.load(navigationAction.request)
            } else if url.scheme == "http" || url.scheme == "https" {
                UIApplication.shared.open(url)
            }
        }
        return nil
    }
}

extension WebController: WKScriptMessageHandler {
    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any],
              body["type"] as? String == "path",
              let path = body["path"] as? String else { return }
        if path != currentPath { currentPath = path }
    }
}

/// WKUserContentController ține handlerul „strong”; folosim un intermediar ca să nu avem un ciclu.
private final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        target?.userContentController(userContentController, didReceive: message)
    }
}

struct InstagramWebView: UIViewRepresentable {
    let webView: WKWebView
    func makeUIView(context: Context) -> WKWebView { webView }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

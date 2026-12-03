import SwiftUI

@main
struct FeedulMeuApp: App {
    @StateObject private var settings = AppSettings()
    @StateObject private var usage = UsageTracker()
    @StateObject private var web = WebController()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(settings)
                .environmentObject(usage)
                .environmentObject(web)
        }
    }
}

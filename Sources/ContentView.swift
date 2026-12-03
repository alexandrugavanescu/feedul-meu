import SwiftUI

struct ContentView: View {
    @EnvironmentObject private var settings: AppSettings
    @EnvironmentObject private var usage: UsageTracker
    @EnvironmentObject private var web: WebController
    @Environment(\.scenePhase) private var scenePhase

    @State private var showSettings = false
    @State private var showLimitScreen = false
    @State private var started = false

    private let ticker = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    var body: some View {
        ZStack {
            InstagramWebView(webView: web.webView)

            FloatingSettingsButton { showSettings = true }

            if showLimitScreen {
                LimitReachedView(onOpenMessages: { showLimitScreen = false })
                    .transition(.opacity)
            }
        }
        .background(Color(.systemBackground).ignoresSafeArea())
        .sheet(isPresented: $showSettings, onDismiss: applyFilters) {
            SettingsView()
                .environmentObject(settings)
                .environmentObject(usage)
        }
        .onAppear {
            guard !started else { return }
            started = true
            usage.rollOverIfNeeded()
            applyFilters()
            showLimitScreen = usage.isReached
        }
        .onChange(of: usage.isReached) { reached in
            applyFilters()
            withAnimation { showLimitScreen = reached }
        }
        .onChange(of: scenePhase) { phase in
            if phase == .active { usage.rollOverIfNeeded() }
        }
        .onReceive(ticker) { _ in
            // Numărăm doar cât timp aplicația e deschisă și ești în feed / profiluri, nu în mesaje.
            guard scenePhase == .active, !showSettings, !showLimitScreen else { return }
            if UsageTracker.counts(path: web.currentPath) { usage.add(1) }
        }
    }

    private func applyFilters() {
        web.apply(options: settings.options, limitReached: usage.isReached)
    }
}

/// Butonul mic de setări. Îl poți trage în sus sau în jos pe marginea din dreapta.
struct FloatingSettingsButton: View {
    var action: () -> Void
    @AppStorage("settingsButtonY") private var storedY: Double = 0.72
    @GestureState private var dragOffset: CGFloat = 0

    var body: some View {
        GeometryReader { geo in
            let height = max(geo.size.height, 1)
            let y = CGFloat(storedY) * height + dragOffset
            Button(action: action) {
                Image(systemName: "slider.horizontal.3")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundColor(.primary)
                    .frame(width: 44, height: 44)
                    .background(.ultraThinMaterial, in: Circle())
                    .overlay(Circle().stroke(Color.primary.opacity(0.12), lineWidth: 1))
                    .shadow(color: .black.opacity(0.2), radius: 3, y: 1)
            }
            .buttonStyle(.plain)
            .opacity(0.85)
            .position(x: geo.size.width - 32, y: min(max(y, 40), height - 40))
            .gesture(
                DragGesture(minimumDistance: 8)
                    .updating($dragOffset) { value, state, _ in state = value.translation.height }
                    .onEnded { value in
                        let newY = (CGFloat(storedY) * height + value.translation.height) / height
                        storedY = Double(min(max(newY, 0.08), 0.92))
                    }
            )
            .accessibilityLabel("Setări")
        }
    }
}

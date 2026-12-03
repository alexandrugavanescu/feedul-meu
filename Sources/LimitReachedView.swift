import SwiftUI

/// Ecranul „Gata pe azi”. Mesajele rămân deschise; feedul se redeschide mâine.
struct LimitReachedView: View {
    @EnvironmentObject private var usage: UsageTracker
    var onOpenMessages: () -> Void

    /// Butonul de prelungire devine activ după o scurtă așteptare.
    @State private var waitLeft = 15
    private let timer = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    var body: some View {
        VStack(spacing: 18) {
            Spacer()
            Image(systemName: "moon.stars")
                .font(.system(size: 54))
                .foregroundStyle(.secondary)
            Text("Gata pe azi")
                .font(.largeTitle.bold())
            Text("Ai folosit cele \(Int(UsageTracker.dailyLimit / 60)) de minute de azi. Feedul se redeschide mâine. Mesajele merg în continuare.")
                .multilineTextAlignment(.center)
                .foregroundStyle(.secondary)
                .padding(.horizontal, 24)
            Spacer()

            Button(action: onOpenMessages) {
                Text("Deschide mesajele").frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)

            if !usage.extensionUsed {
                Button {
                    usage.useExtension()
                } label: {
                    Text(waitLeft > 0
                         ? "Încă 5 minute (în \(waitLeft) s)"
                         : "Încă 5 minute, o singură dată azi")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(.bordered)
                .controlSize(.large)
                .disabled(waitLeft > 0)
            } else {
                Text("Ai folosit deja cele 5 minute în plus de azi.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
        }
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(.systemBackground).ignoresSafeArea())
        .onReceive(timer) { _ in
            if waitLeft > 0 { waitLeft -= 1 }
        }
    }
}

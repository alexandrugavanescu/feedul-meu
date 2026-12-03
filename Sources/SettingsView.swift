import SwiftUI

struct SettingsView: View {
    @EnvironmentObject private var settings: AppSettings
    @EnvironmentObject private var usage: UsageTracker
    @Environment(\.dismiss) private var dismiss

    /// Ca să oprești o protecție aștepți 20 de secunde de la deschiderea setărilor. Ca s-o pornești, nu.
    @State private var unlockIn = 20
    private let timer = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    var body: some View {
        NavigationStack {
            Form {
                if unlockIn > 0 {
                    Section {
                        Label("Poți opri o protecție în \(unlockIn) s. Le poți porni oricând.",
                              systemImage: "hourglass")
                            .font(.footnote)
                    }
                }

                Section("Short-form") {
                    protection("Oprește Reels",
                               "Fără tab-ul Reels și fără reels sau clipuri în feed",
                               \.blockReels)
                    protection("Oprește Explore",
                               "Căutarea merge, grila cu recomandări nu",
                               \.blockExplore)
                    protection("Oprește Stories", nil, \.blockStories)
                }

                Section("Feed") {
                    protection("Doar oameni pe care îi urmărești",
                               "Feedul Following, în ordine cronologică",
                               \.followingOnly)
                    protection("Ascunde reclamele", nil, \.hideAds)
                    protection("Ascunde sugestiile", nil, \.hideSuggested)
                }

                Section("Mod") {
                    protection("Doar mesaje", "Se deschid doar DM-urile", \.messagesOnly)
                }

                Section {
                    LabeledContent("Folosit azi", value: minutes(usage.usedToday))
                    LabeledContent("Limită", value: usage.extensionUsed ? "30 + 5 min" : "30 min")
                    ProgressView(value: min(usage.usedToday, usage.allowance), total: usage.allowance)
                } header: {
                    Text("Limită zilnică")
                } footer: {
                    Text("Limita e fixă și nu se poate opri din aplicație. Timpul petrecut în mesaje nu se socotește. Se resetează la miezul nopții.")
                }
            }
            .navigationTitle("Feedul Meu")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Gata") { dismiss() }
                }
            }
        }
        .onReceive(timer) { _ in
            if unlockIn > 0 { unlockIn -= 1 }
        }
    }

    private func protection(_ title: String,
                            _ subtitle: String?,
                            _ key: WritableKeyPath<FilterOptions, Bool>) -> some View {
        let isOn = settings.options[keyPath: key]
        let binding = Binding<Bool>(
            get: { settings.options[keyPath: key] },
            set: { newValue in
                // Pornirea merge mereu; oprirea doar după ce trece așteptarea.
                if newValue || unlockIn == 0 {
                    settings.options[keyPath: key] = newValue
                }
            }
        )
        return Toggle(isOn: binding) {
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                if let subtitle {
                    Text(subtitle).font(.caption).foregroundStyle(.secondary)
                }
            }
        }
        .disabled(isOn && unlockIn > 0)
    }

    private func minutes(_ seconds: TimeInterval) -> String {
        let s = Int(seconds)
        return String(format: "%d:%02d", s / 60, s % 60)
    }
}

import Foundation

/// Protecțiile din aplicație. Pentru toate, „pornit” înseamnă „mai strict”.
struct FilterOptions: Codable, Equatable {
    var followingOnly = true
    var blockReels = true
    var blockExplore = true
    var hideAds = true
    var hideSuggested = true
    var blockStories = false
    var messagesOnly = false

    init() {}

    // Citim cu valori implicite, ca setările vechi să meargă și după ce adăugăm opțiuni noi.
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let d = FilterOptions()
        followingOnly = try c.decodeIfPresent(Bool.self, forKey: .followingOnly) ?? d.followingOnly
        blockReels = try c.decodeIfPresent(Bool.self, forKey: .blockReels) ?? d.blockReels
        blockExplore = try c.decodeIfPresent(Bool.self, forKey: .blockExplore) ?? d.blockExplore
        hideAds = try c.decodeIfPresent(Bool.self, forKey: .hideAds) ?? d.hideAds
        hideSuggested = try c.decodeIfPresent(Bool.self, forKey: .hideSuggested) ?? d.hideSuggested
        blockStories = try c.decodeIfPresent(Bool.self, forKey: .blockStories) ?? d.blockStories
        messagesOnly = try c.decodeIfPresent(Bool.self, forKey: .messagesOnly) ?? d.messagesOnly
    }
}

final class AppSettings: ObservableObject {
    private static let key = "filterOptions.v1"

    @Published var options: FilterOptions {
        didSet { save() }
    }

    init() {
        if let data = UserDefaults.standard.data(forKey: Self.key),
           let decoded = try? JSONDecoder().decode(FilterOptions.self, from: data) {
            options = decoded
        } else {
            options = FilterOptions()
        }
    }

    private func save() {
        if let data = try? JSONEncoder().encode(options) {
            UserDefaults.standard.set(data, forKey: Self.key)
        }
    }
}

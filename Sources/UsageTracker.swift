import Foundation

/// Limita zilnică: 30 de minute, plus o singură prelungire de 5 minute pe zi.
/// Nu există nicio setare care s-o oprească sau s-o schimbe.
final class UsageTracker: ObservableObject {
    static let dailyLimit: TimeInterval = 30 * 60
    static let extensionLength: TimeInterval = 5 * 60

    @Published private(set) var usedToday: TimeInterval = 0
    @Published private(set) var extensionUsed = false
    @Published private(set) var isReached = false

    private let defaults = UserDefaults.standard
    private var dayKey = ""

    init() {
        dayKey = defaults.string(forKey: "usage.day") ?? ""
        usedToday = defaults.double(forKey: "usage.used")
        extensionUsed = defaults.bool(forKey: "usage.extension")
        rollOverIfNeeded()
        updateReached()
    }

    var allowance: TimeInterval {
        Self.dailyLimit + (extensionUsed ? Self.extensionLength : 0)
    }

    var remaining: TimeInterval { max(0, allowance - usedToday) }

    /// Timpul petrecut în mesaje sau pe paginile de logare nu se socotește.
    static func counts(path: String) -> Bool {
        let free = ["/direct", "/accounts/", "/challenge/", "/two_factor", "/auth_platform/", "/consent/"]
        return !free.contains { path.hasPrefix($0) }
    }

    func add(_ seconds: TimeInterval) {
        rollOverIfNeeded()
        guard !isReached else { return }
        usedToday += seconds
        updateReached()
        save()
    }

    func useExtension() {
        rollOverIfNeeded()
        guard !extensionUsed else { return }
        extensionUsed = true
        updateReached()
        save()
    }

    /// La miezul nopții (ora telefonului) totul o ia de la zero.
    func rollOverIfNeeded() {
        let today = Self.key(for: Date())
        guard today != dayKey else { return }
        dayKey = today
        usedToday = 0
        extensionUsed = false
        updateReached()
        save()
    }

    private func updateReached() {
        let reached = usedToday >= allowance
        if reached != isReached { isReached = reached }
    }

    private func save() {
        defaults.set(dayKey, forKey: "usage.day")
        defaults.set(usedToday, forKey: "usage.used")
        defaults.set(extensionUsed, forKey: "usage.extension")
    }

    private static func key(for date: Date) -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = .current
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: date)
    }
}

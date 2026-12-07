// Связь с сайтом: запись воды и сегодняшний итог через функцию quick-log (личная ссылка с сайта, раздел «Вода»)
import Foundation

/// Вода за сегодня — ответ сервера
struct WaterStatus: Codable, Equatable {
    var total: Int
    var goal: Int
    var glasses: Int
    var text: String
    var updated: Date

    var progress: Double { goal > 0 ? min(1, Double(total) / Double(goal)) : 0 }
    var done: Bool { glasses == 0 && goal > 0 }

    static let sample = WaterStatus(total: 1250, goal: 2200, glasses: 4, text: "Сегодня 1 250 из 2 200 мл — осталось 4 стак.", updated: .now)
}

enum WaterError: LocalizedError {
    case noLink, server(String), network

    var errorDescription: String? {
        switch self {
        case .noLink: return "Вставьте личную ссылку с сайта"
        case .server(let text): return text
        case .network: return "Нет связи с сервером"
        }
    }
}

enum WaterAPI {
    /// Из скопированной ссылки оставить адрес функции и личный ключ (лишние ml, format отбрасываются)
    static func baseURL(from link: String?) -> URL? {
        guard let link else { return nil }
        let trimmed = link.trimmingCharacters(in: .whitespacesAndNewlines)
        guard var c = URLComponents(string: trimmed), c.scheme == "https", c.host != nil,
              let token = c.queryItems?.first(where: { $0.name == "t" })?.value, token.count >= 20 else { return nil }
        c.queryItems = [URLQueryItem(name: "t", value: token)]
        return c.url
    }

    /// ml > 0 — записать воду; ml = 0 — только узнать итог; undo — убрать последнюю запись
    @discardableResult
    static func call(link: String, ml: Int = 0, undo: Bool = false) async throws -> WaterStatus {
        guard let base = baseURL(from: link), var c = URLComponents(url: base, resolvingAgainstBaseURL: false) else { throw WaterError.noLink }
        var items = c.queryItems ?? []
        items.append(URLQueryItem(name: "format", value: "json"))
        items.append(URLQueryItem(name: "ml", value: String(ml)))
        if undo { items.append(URLQueryItem(name: "undo", value: "1")) }
        c.queryItems = items
        guard let url = c.url else { throw WaterError.noLink }

        var req = URLRequest(url: url)
        req.timeoutInterval = 25
        req.cachePolicy = .reloadIgnoringLocalCacheData
        // Сервер после простоя «просыпается» несколько секунд — при сбое связи пробуем ещё раз
        let data: Data
        let resp: URLResponse
        do { (data, resp) = try await URLSession.shared.data(for: req) }
        catch {
            do { (data, resp) = try await URLSession.shared.data(for: req) } catch { throw WaterError.network }
        }

        struct Reply: Decodable { let text: String; let total: Int?; let goal: Int?; let glasses: Int? }
        guard let r = try? JSONDecoder().decode(Reply.self, from: data) else { throw WaterError.network }
        guard (resp as? HTTPURLResponse)?.statusCode == 200, let total = r.total, let goal = r.goal, let glasses = r.glasses else {
            throw WaterError.server(r.text)
        }
        let status = WaterStatus(total: total, goal: goal, glasses: glasses, text: r.text, updated: .now)
        WaterCache.save(status, for: link)
        return status
    }
}

/// Последний известный итог — чтобы виджет сразу показывал цифры, даже без связи
enum WaterCache {
    private static var store: UserDefaults { .standard }

    private static func key(_ link: String) -> String {
        let token = WaterAPI.baseURL(from: link)?.absoluteString ?? "none"
        return "water.status." + String(token.suffix(12))
    }

    static func save(_ s: WaterStatus, for link: String) {
        if let data = try? JSONEncoder().encode(s) { store.set(data, forKey: key(link)) }
    }

    /// Только сегодняшний: вчерашний итог не показываем
    static func load(for link: String?) -> WaterStatus? {
        guard let link, let data = store.data(forKey: key(link)),
              let s = try? JSONDecoder().decode(WaterStatus.self, from: data),
              Calendar.current.isDateInToday(s.updated) else { return nil }
        return s
    }
}

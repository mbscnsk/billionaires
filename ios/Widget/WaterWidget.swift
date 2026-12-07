// Виджет «Вода»: экран «Домой» (малый, средний), экран блокировки (круглый, прямоугольный, строка)
import AppIntents
import SwiftUI
import WidgetKit

struct WaterEntry: TimelineEntry {
    let date: Date
    let link: String?
    let status: WaterStatus?
    let error: String?
}

struct WaterProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> WaterEntry {
        WaterEntry(date: .now, link: "preview", status: .sample, error: nil)
    }

    func snapshot(for config: WaterConfigIntent, in context: Context) async -> WaterEntry {
        // В галерее виджетов — образец с цифрами
        if context.isPreview && WaterAPI.baseURL(from: config.link) == nil {
            return WaterEntry(date: .now, link: "preview", status: .sample, error: nil)
        }
        return await entry(for: config)
    }

    func timeline(for config: WaterConfigIntent, in context: Context) async -> Timeline<WaterEntry> {
        let e = await entry(for: config)
        // Обновлять каждые 30 минут и сразу после полуночи (новый день — с нуля)
        let midnight = Calendar.current.startOfDay(for: .now.addingTimeInterval(86_400)).addingTimeInterval(60)
        let next = min(Date.now.addingTimeInterval(30 * 60), midnight)
        return Timeline(entries: [e], policy: .after(next))
    }

    private func entry(for config: WaterConfigIntent) async -> WaterEntry {
        guard let link = config.link, WaterAPI.baseURL(from: link) != nil else {
            return WaterEntry(date: .now, link: nil, status: nil, error: nil)
        }
        do {
            let s = try await WaterAPI.call(link: link)
            return WaterEntry(date: .now, link: link, status: s, error: nil)
        } catch {
            // Нет связи — показать последний известный итог
            let cached = WaterCache.load(for: link)
            return WaterEntry(date: .now, link: link, status: cached ?? WaterStatus(total: 0, goal: 0, glasses: 0, text: "", updated: .now), error: error.localizedDescription)
        }
    }
}

struct WaterWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: WaterEntry

    var body: some View {
        switch family {
        case .systemMedium:
            MediumWater(status: entry.status, link: entry.link, error: entry.error)
        case .accessoryCircular:
            if let s = entry.status, s.goal > 0 {
                Gauge(value: s.progress) {
                    Image(systemName: "drop.fill")
                } currentValueLabel: {
                    Text(s.done ? "✓" : "\(s.glasses)")
                }
                .gaugeStyle(.accessoryCircular)
            } else {
                Image(systemName: "drop.fill").font(.title2)
            }
        case .accessoryRectangular:
            if let s = entry.status, s.goal > 0 {
                VStack(alignment: .leading, spacing: 2) {
                    Text("💧 \(Fmt.n(s.total)) / \(Fmt.n(s.goal)) мл").font(.headline).lineLimit(1).minimumScaleFactor(0.8)
                    Gauge(value: s.progress) { EmptyView() }.gaugeStyle(.accessoryLinearCapacity)
                    Text(Fmt.left(s)).font(.caption).lineLimit(1)
                }
            } else {
                Text("💧 Настройте виджет: вставьте ссылку с сайта").font(.caption)
            }
        case .accessoryInline:
            if let s = entry.status, s.goal > 0 {
                Text("💧 \(Fmt.n(s.total)) из \(Fmt.n(s.goal)) мл")
            } else {
                Text("💧 Вода")
            }
        default:
            SmallWater(status: entry.status, link: entry.link)
        }
    }
}

struct WaterWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "water", intent: WaterConfigIntent.self, provider: WaterProvider()) { entry in
            WaterWidgetView(entry: entry)
                .containerBackground(for: .widget) { Theme.background }
        }
        .configurationDisplayName("Вода")
        .description("Сколько выпито сегодня и кнопки +250 / +500 мл. Записи сразу попадают на сайт.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

@main
struct BillionairesWidgets: WidgetBundle {
    var body: some Widget {
        WaterWidget()
    }
}

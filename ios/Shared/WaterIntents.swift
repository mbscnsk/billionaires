// Действия для виджета: настройка (личная ссылка) и кнопки «+250 / +500 / отменить»
import AppIntents
import WidgetKit

/// Настройка виджета: нажать и удерживать виджет → «Изменить виджет» → вставить ссылку
struct WaterConfigIntent: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Вода"
    static let description = IntentDescription("Вставьте личную ссылку с сайта Billionaires: раздел «Вода» → «Скопировать ссылку».")

    @Parameter(title: "Личная ссылка")
    var link: String?

    init() {}
    init(link: String?) { self.link = link }
}

/// Кнопка на виджете: записать воду, не открывая приложение
struct AddWaterIntent: AppIntent {
    static let title: LocalizedStringResource = "Записать воду"
    static let isDiscoverable = false

    @Parameter(title: "Миллилитры") var ml: Int
    @Parameter(title: "Ссылка") var link: String
    @Parameter(title: "Отменить последнюю запись") var undo: Bool

    init() {}
    init(ml: Int, link: String, undo: Bool = false) {
        self.ml = ml
        self.link = link
        self.undo = undo
    }

    func perform() async throws -> some IntentResult {
        _ = try? await WaterAPI.call(link: link, ml: undo ? 0 : ml, undo: undo)
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

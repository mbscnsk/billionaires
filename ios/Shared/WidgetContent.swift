// Содержимое виджета «Домой» (малый и средний размер). Лежит в общей папке, чтобы приложение показывало такой же образец
import AppIntents
import SwiftUI

/// Малый виджет: кольцо и кнопка «+250 мл»
struct SmallWater: View {
    var status: WaterStatus?
    var link: String?

    var body: some View {
        if let link, let status {
            VStack(spacing: 8) {
                WaterGauge(status: status, size: 92, lineWidth: 9)
                Button(intent: AddWaterIntent(ml: 250, link: link)) {
                    PillLabel(title: "250 мл", icon: "plus", compact: true)
                }
                .buttonStyle(.plain)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            SetupHint(compact: true)
        }
    }
}

/// Средний виджет: кольцо, сколько осталось и кнопки +250 / +500 / отменить
struct MediumWater: View {
    var status: WaterStatus?
    var link: String?
    var error: String?

    var body: some View {
        if let link, let status {
            HStack(spacing: 16) {
                WaterGauge(status: status, size: 118, lineWidth: 11)
                VStack(alignment: .leading, spacing: 8) {
                    Text("ВОДА СЕГОДНЯ")
                        .font(.system(size: 10, weight: .semibold))
                        .kerning(1.2)
                        .foregroundStyle(Theme.gold2)
                    Text(Fmt.left(status))
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(Theme.text)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                    if let error {
                        Text(error).font(.system(size: 10)).foregroundStyle(Theme.muted).lineLimit(1)
                    } else {
                        Text("\(Int((status.progress * 100).rounded())) % нормы · по 250 мл")
                            .font(.system(size: 12))
                            .foregroundStyle(Theme.muted)
                            .lineLimit(1)
                    }
                    Spacer(minLength: 0)
                    HStack(spacing: 6) {
                        Button(intent: AddWaterIntent(ml: 250, link: link)) { PillLabel(title: "250", icon: "plus", compact: true) }
                        Button(intent: AddWaterIntent(ml: 500, link: link)) { PillLabel(title: "500", icon: "plus", compact: true) }
                        Button(intent: AddWaterIntent(ml: 0, link: link, undo: true)) {
                            PillLabel(title: "", icon: "arrow.uturn.backward", primary: false, compact: true)
                        }
                        .frame(width: 38)
                    }
                    .buttonStyle(.plain)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            SetupHint(compact: false)
        }
    }
}

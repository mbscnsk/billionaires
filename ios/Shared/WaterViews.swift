// Внешний вид: цвета как на сайте (ночная тема, золото), кольцо воды и кнопки
import SwiftUI

enum Theme {
    static let bgTop = Color(red: 0.09, green: 0.085, blue: 0.075)
    static let bgBottom = Color(red: 0.035, green: 0.035, blue: 0.045)
    static let gold = Color(red: 0.886, green: 0.753, blue: 0.502)
    static let gold2 = Color(red: 0.722, green: 0.573, blue: 0.31)
    static let water = Color(red: 0.498, green: 0.769, blue: 0.91)
    static let water2 = Color(red: 0.31, green: 0.639, blue: 0.812)
    static let text = Color(red: 0.957, green: 0.941, blue: 0.91)
    static let muted = Color(red: 0.608, green: 0.588, blue: 0.545)
    static var background: LinearGradient { LinearGradient(colors: [bgTop, bgBottom], startPoint: .top, endPoint: .bottom) }
}

enum Fmt {
    /// 1250 → «1 250»
    static func n(_ v: Int) -> String {
        let f = NumberFormatter()
        f.numberStyle = .decimal
        f.groupingSeparator = "\u{2009}"
        f.usesGroupingSeparator = true
        return f.string(from: NSNumber(value: v)) ?? String(v)
    }

    /// 1 стакан, 2 стакана, 5 стаканов
    static func glasses(_ n: Int) -> String {
        let m10 = n % 10, m100 = n % 100
        let word = (m10 == 1 && m100 != 11) ? "стакан" : ((2...4).contains(m10) && !(12...14).contains(m100)) ? "стакана" : "стаканов"
        return "\(n) \(word)"
    }

    static func left(_ s: WaterStatus) -> String { s.done ? "Норма выполнена ✨" : "Осталось \(glasses(s.glasses))" }
}

/// Кольцо прогресса воды
struct WaterRing: View {
    var progress: Double
    var lineWidth: CGFloat

    var body: some View {
        ZStack {
            Circle().stroke(Color.white.opacity(0.09), lineWidth: lineWidth)
            Circle()
                .trim(from: 0, to: max(0.004, progress))
                .stroke(
                    LinearGradient(colors: progress >= 1 ? [Theme.gold, Theme.gold2] : [Theme.water, Theme.water2], startPoint: .top, endPoint: .bottom),
                    style: StrokeStyle(lineWidth: lineWidth, lineCap: .round)
                )
                .rotationEffect(.degrees(-90))
        }
    }
}

/// Кольцо с цифрами внутри
struct WaterGauge: View {
    var status: WaterStatus
    var size: CGFloat
    var lineWidth: CGFloat

    var body: some View {
        ZStack {
            WaterRing(progress: status.progress, lineWidth: lineWidth)
            VStack(spacing: 0) {
                Text(Fmt.n(status.total))
                    .font(.system(size: size * 0.24, weight: .semibold, design: .serif))
                    .foregroundStyle(Theme.gold)
                    .minimumScaleFactor(0.6)
                    .lineLimit(1)
                Text("из \(Fmt.n(status.goal)) мл")
                    .font(.system(size: size * 0.105, weight: .medium))
                    .foregroundStyle(Theme.muted)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
            .padding(.horizontal, lineWidth + 4)
        }
        .frame(width: size, height: size)
    }
}

/// Золотая кнопка-капсула (подпись внутри кнопки)
struct PillLabel: View {
    var title: String
    var icon: String?
    var primary: Bool = true
    var compact: Bool = false

    var body: some View {
        HStack(spacing: 4) {
            if let icon { Image(systemName: icon).font(.system(size: compact ? 11 : 12, weight: .semibold)) }
            if !title.isEmpty { Text(title).font(.system(size: compact ? 12 : 13, weight: .semibold)).lineLimit(1) }
        }
        .foregroundStyle(primary ? Color.black.opacity(0.85) : Theme.text)
        .padding(.horizontal, compact ? 8 : 12)
        .frame(maxWidth: .infinity, minHeight: compact ? 28 : 32)
        .background(
            Capsule().fill(primary
                ? AnyShapeStyle(LinearGradient(colors: [Theme.gold, Theme.gold2], startPoint: .topLeading, endPoint: .bottomTrailing))
                : AnyShapeStyle(Color.white.opacity(0.1)))
        )
    }
}

/// Подсказка, когда в виджете ещё нет ссылки
struct SetupHint: View {
    var compact: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Label("Вода", systemImage: "drop.fill")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(Theme.water)
            Text("Нажмите и удерживайте виджет → «Изменить виджет» → вставьте ссылку с сайта")
                .font(.system(size: compact ? 11 : 12))
                .foregroundStyle(Theme.text)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
}

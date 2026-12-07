// Главный экран: личная ссылка, вода за сегодня, образец виджета и инструкция
import SwiftUI
import UIKit
import WidgetKit

struct ContentView: View {
    @AppStorage("link") private var link = ""
    @Environment(\.scenePhase) private var phase
    @State private var status: WaterStatus?
    @State private var message: String?
    @State private var busy = false
    @State private var copied = false

    private var linkOK: Bool { WaterAPI.baseURL(from: link) != nil }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("ВОДА · ВИДЖЕТ").font(.system(size: 11, weight: .semibold)).kerning(1.5).foregroundStyle(Theme.gold2)
                    Text("Billionaires").font(.system(size: 34, weight: .regular, design: .serif)).foregroundStyle(Theme.gold)
                }

                card { linkSection }

                if linkOK {
                    card { todaySection }
                }

                Text("ТАК ВЫГЛЯДИТ ВИДЖЕТ").font(.system(size: 11, weight: .semibold)).kerning(1.5).foregroundStyle(Theme.gold2)
                HStack(spacing: 14) {
                    widgetSample(width: 158) { SmallWater(status: status ?? .sample, link: link.isEmpty ? "preview" : link) }
                    Spacer(minLength: 0)
                }
                widgetSample(width: nil) { MediumWater(status: status ?? .sample, link: link.isEmpty ? "preview" : link) }

                card { guideSection }
            }
            .padding(20)
        }
        .background(Theme.background.ignoresSafeArea())
        .task { await refresh() }
        .onChange(of: phase) { _, p in if p == .active { Task { await refresh() } } }
    }

    // MARK: Ссылка
    private var linkSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Личная ссылка").font(.headline).foregroundStyle(Theme.text)
            Text("На сайте: «Ещё» → «Вода» → «Скопировать ссылку». Затем нажмите «Вставить».")
                .font(.footnote).foregroundStyle(Theme.muted)
            HStack(spacing: 8) {
                Text(linkOK ? "Ссылка сохранена ✓" : (link.isEmpty ? "Ссылки нет" : "Это не та ссылка"))
                    .font(.subheadline).foregroundStyle(linkOK ? Theme.water : Theme.muted)
                Spacer()
                Button("Вставить") {
                    link = UIPasteboard.general.string?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
                    Task { await refresh() }
                }
                .buttonStyle(.borderedProminent).tint(Theme.gold).foregroundStyle(.black)
            }
            if linkOK {
                Button(copied ? "Скопировано — вставьте в настройках виджета" : "Скопировать ссылку для виджета") {
                    UIPasteboard.general.string = link
                    copied = true
                }
                .font(.footnote)
                .tint(Theme.gold)
            }
        }
    }

    // MARK: Сегодня
    private var todaySection: some View {
        HStack(spacing: 16) {
            WaterGauge(status: status ?? WaterStatus(total: 0, goal: 0, glasses: 0, text: "", updated: .now), size: 120, lineWidth: 11)
            VStack(alignment: .leading, spacing: 10) {
                Text(status.map(Fmt.left) ?? (busy ? "Загружаю…" : "—")).font(.headline).foregroundStyle(Theme.text)
                if let message { Text(message).font(.caption).foregroundStyle(Theme.muted) }
                HStack(spacing: 6) {
                    Button { Task { await add(250) } } label: { PillLabel(title: "250", icon: "plus", compact: true) }
                    Button { Task { await add(500) } } label: { PillLabel(title: "500", icon: "plus", compact: true) }
                    Button { Task { await add(0, undo: true) } } label: { PillLabel(title: "", icon: "arrow.uturn.backward", primary: false, compact: true) }
                        .frame(width: 40)
                }
                .buttonStyle(.plain)
                .disabled(busy)
            }
        }
    }

    // MARK: Инструкция
    private var guideSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Как поставить виджет").font(.headline).foregroundStyle(Theme.text)
            step(1, "На экране «Домой» нажмите и удерживайте пустое место → «Изменить» → «Добавить виджет».")
            step(2, "Найдите Billionaires → «Вода», выберите размер → «Добавить виджет».")
            step(3, "Нажмите на виджет и удерживайте → «Изменить виджет» → в поле «Личная ссылка» вставьте ссылку (кнопка выше её копирует).")
            step(4, "Экран блокировки: удерживайте его → «Настроить» → «Экран блокировки» → добавьте «Вода» в ряд виджетов.")
        }
    }

    private func step(_ n: Int, _ text: String) -> some View {
        HStack(alignment: .top, spacing: 8) {
            Text("\(n)").font(.footnote.weight(.semibold)).foregroundStyle(Theme.gold).frame(width: 14)
            Text(text).font(.footnote).foregroundStyle(Theme.text).fixedSize(horizontal: false, vertical: true)
        }
    }

    private func card<C: View>(@ViewBuilder _ content: () -> C) -> some View {
        content()
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 20).fill(Color.white.opacity(0.05)))
            .overlay(RoundedRectangle(cornerRadius: 20).stroke(Theme.gold.opacity(0.18)))
    }

    private func widgetSample<C: View>(width: CGFloat?, @ViewBuilder _ content: () -> C) -> some View {
        content()
            .padding(16)
            .frame(width: width, height: 158)
            .frame(maxWidth: width == nil ? .infinity : nil)
            .background(RoundedRectangle(cornerRadius: 24).fill(Theme.background))
            .overlay(RoundedRectangle(cornerRadius: 24).stroke(Color.white.opacity(0.08)))
    }

    // MARK: Сеть
    private func refresh() async {
        guard linkOK else { return }
        busy = true
        defer { busy = false }
        do {
            status = try await WaterAPI.call(link: link)
            message = nil
        } catch {
            message = error.localizedDescription
        }
        WidgetCenter.shared.reloadAllTimelines()
    }

    private func add(_ ml: Int, undo: Bool = false) async {
        busy = true
        defer { busy = false }
        do {
            status = try await WaterAPI.call(link: link, ml: ml, undo: undo)
            message = nil
        } catch {
            message = error.localizedDescription
        }
        WidgetCenter.shared.reloadAllTimelines()
    }
}

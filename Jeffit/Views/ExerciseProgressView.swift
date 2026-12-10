import SwiftUI
import SwiftData
import Charts

/// Progress of one exercise: chart, rep goal and history. No logging here.
struct ExerciseProgressView: View {
    @Bindable var exercise: Exercise
    @Environment(Router.self) private var router

    private var history: [ExerciseLog] { Progression.logs(for: exercise) }

    var body: some View {
        let logs = history
        Page {
            CreamHeader {
                BackButton()
                Spacer()
                Button {
                    router.path.append(Route.exerciseSettings(exercise))
                } label: {
                    Image(systemName: "slider.horizontal.3")
                        .font(.system(size: 18))
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .padding(.trailing, -10)
                .accessibilityLabel("Oefening instellen")
            } content: {
                HeaderTitle(text: exercise.name, size: 26)
                HeaderCaption(text: subtitle(logs))
                if logs.filter({ $0.weight != nil }).count >= 2 {
                    WeightChart(logs: logs)
                        .frame(height: 50)
                        .padding(.top, 6)
                }
            }
        } content: {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    goalSection
                    Hairline().padding(.top, 8)
                    SectionLabel(text: "Geschiedenis").padding(.top, 12)
                    if logs.isEmpty {
                        Text("Nog geen trainingen met deze oefening.")
                            .font(.app(14))
                            .foregroundStyle(Color.muted)
                            .padding(.vertical, 12)
                    }
                    ForEach(logs) { log in
                        historyRow(log)
                    }
                }
                .padding(.horizontal, 24)
                .padding(.top, 16)
                .padding(.bottom, 24)
            }
        }
    }

    private func subtitle(_ logs: [ExerciseLog]) -> String {
        let now = weightText(exercise.weight)
        guard let first = logs.last(where: { $0.weight != nil }), let start = first.weight,
              let current = exercise.weight, current != start else { return now }
        let diff = current - start
        return "\(now) · \(diff > 0 ? "+" : "−")\(abs(diff).kgString) kg sinds \(DutchDate.month(first.date))"
    }

    // MARK: Rep goal

    private var goalSection: some View {
        let range = Progression.range(exercise)
        let goal = Progression.target(for: exercise)
        let suggestion = Progression.suggestion(for: exercise)
        return VStack(alignment: .leading, spacing: 8) {
            HStack {
                SectionLabel(text: "Repdoel")
                Spacer()
                SectionLabel(text: "bereik \(range.lowerBound) tot \(range.upperBound)")
            }
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(Array(range), id: \.self) { reps in
                        ladderStep(reps, goal: goal)
                    }
                }
            }
            HStack(spacing: 12) {
                if let suggestion {
                    Text(Progression.reason(suggestion, exercise))
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Button(Progression.actionTitle(suggestion)) {
                        Progression.apply(suggestion, to: exercise)
                    }
                    .buttonStyle(OutlineButtonStyle())
                } else {
                    Text(Progression.hint(for: exercise))
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            .font(.app(13, .footnote))
            .foregroundStyle(Color.muted)
            .frame(minHeight: 52)
        }
    }

    private func ladderStep(_ reps: Int, goal: Int) -> some View {
        Button {
            exercise.targetReps = reps
        } label: {
            Text("\(reps)")
                .font(.app(15))
                .monospacedDigit()
                .frame(width: 52, height: 44)
                .foregroundStyle(reps == goal ? Color.ink : (reps < goal || reps == goal + 1 ? Color.cream : Color.muted))
                .background {
                    if reps == goal {
                        Capsule().fill(Color.cream)
                    } else if reps < goal {
                        Capsule().fill(Color.field)
                    } else if reps == goal + 1 {
                        Capsule().strokeBorder(Color.muted, style: StrokeStyle(lineWidth: 1, dash: [3, 3]))
                    } else {
                        Capsule().strokeBorder(Color.outline, lineWidth: 1)
                    }
                }
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Repdoel \(reps)")
        .accessibilityAddTraits(reps == goal ? .isSelected : [])
    }

    // MARK: History

    private func historyRow(_ log: ExerciseLog) -> some View {
        let row = HStack(spacing: 12) {
            Text(DutchDate.short(log.date))
                .font(.app(14))
                .foregroundStyle(Color.muted)
                .frame(width: 80, alignment: .leading)
            Text(log.repsText)
                .font(.app(15))
                .monospacedDigit()
                .frame(maxWidth: .infinity, alignment: .leading)
            if log.session?.isHeavyDay == true {
                HeavyDayTag()
            }
            Text(weightText(log.weight))
                .font(.app(15))
                .monospacedDigit()
        }
        .frame(minHeight: 52)
        .overlay(alignment: .bottom) { Hairline() }
        .contentShape(Rectangle())

        return Group {
            if let session = log.session {
                Button { router.path.append(Route.session(session)) } label: { row }
                    .buttonStyle(.plain)
                    .accessibilityHint("Bekijk training")
            } else {
                row
            }
        }
    }
}

struct WeightChart: View {
    let logs: [ExerciseLog]

    var body: some View {
        let points = logs.filter { $0.weight != nil }.sorted { $0.date < $1.date }
        Chart {
            ForEach(points) { log in
                LineMark(x: .value("Datum", log.date), y: .value("kg", log.weight ?? 0))
                    .foregroundStyle(Color.ink)
                    .lineStyle(StrokeStyle(lineWidth: 2, lineJoin: .round))
                    .interpolationMethod(.stepEnd)
            }
            if let last = points.last {
                PointMark(x: .value("Datum", last.date), y: .value("kg", last.weight ?? 0))
                    .foregroundStyle(Color.ink)
                    .symbolSize(60)
            }
        }
        .chartXAxis(.hidden)
        .chartYAxis {
            AxisMarks(values: .automatic(desiredCount: 3)) { _ in
                AxisGridLine().foregroundStyle(Color.lineOnCream)
            }
        }
        .chartYScale(domain: .automatic(includesZero: false))
        .accessibilityHidden(true)
    }
}

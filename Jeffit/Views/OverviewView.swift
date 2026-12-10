import SwiftUI
import SwiftData
import Charts

struct OverviewView: View {
    @Environment(Router.self) private var router
    @Query(sort: \WorkoutPlan.order) private var plans: [WorkoutPlan]
    @Query(sort: \Exercise.order) private var exercises: [Exercise]
    @Query(sort: \WorkoutSession.date, order: .reverse) private var sessions: [WorkoutSession]

    @AppStorage("selectedPlan") private var selectedPlan = 0
    @State private var activePlan: WorkoutPlan?

    private var plan: WorkoutPlan? {
        plans.isEmpty ? nil : plans[min(max(selectedPlan, 0), plans.count - 1)]
    }

    var body: some View {
        Page {
            header
        } content: {
            VStack(spacing: 0) {
                ScrollView {
                    VStack(alignment: .leading, spacing: 0) {
                        WeekStrip(sessions: sessions)
                            .padding(.bottom, 18)
                        if plans.isEmpty {
                            emptyPlans
                        } else {
                            PlanPicker(plans: plans, selection: $selectedPlan)
                                .padding(.bottom, 8)
                            if let plan {
                                ForEach(plan.sortedExercises) { exercise in
                                    Button {
                                        router.path.append(Route.exercise(exercise))
                                    } label: {
                                        ExerciseListRow(exercise: exercise)
                                    }
                                    .buttonStyle(.plain)
                                }
                                if plan.sortedExercises.isEmpty {
                                    Text("Dit schema heeft nog geen oefeningen. Voeg ze toe via het tandwiel.")
                                        .font(.app(14))
                                        .foregroundStyle(Color.muted)
                                        .padding(.vertical, 16)
                                }
                            }
                        }
                    }
                    .padding(.horizontal, 24)
                    .padding(.top, 8)
                    .padding(.bottom, 16)
                }
                if let plan, !plan.sortedExercises.isEmpty {
                    Button("Start \(plan.name)") { activePlan = plan }
                        .buttonStyle(PrimaryButtonStyle())
                        .padding(.horizontal, 24)
                        .padding(.bottom, 12)
                }
            }
        }
        .fullScreenCover(item: $activePlan) { plan in
            TrainingView(plan: plan)
        }
    }

    // MARK: Header with growth chart

    private var growth: [Progression.GrowthPoint] {
        Progression.growthSeries(exercises)
    }

    private var header: some View {
        let points = growth
        return CreamHeader {
            if let first = points.first {
                HeaderCaption(text: "Gemiddelde groei sinds \(DutchDate.month(first.date))")
            } else {
                HeaderCaption(text: "Gemiddelde groei")
            }
            Spacer()
            Button {
                router.path.append(Route.settings)
            } label: {
                Image(systemName: "gearshape")
                    .font(.system(size: 20))
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .padding(.trailing, -10)
            .accessibilityLabel("Instellingen")
        } content: {
            if let last = points.last {
                let value = last.percent.rounded()
                Text((value >= 0 ? "+" : "") + "\(Int(value))%")
                    .font(.app(32, .largeTitle))
                    .accessibilityLabel("Gemiddeld \(Int(value)) procent zwaarder")
                if points.count >= 2 {
                    GrowthChart(points: points)
                        .frame(height: 64)
                }
            } else {
                Text("Nog geen trainingen")
                    .font(.app(24, .title))
                Text("Na je eerste training zie je hier hoe je gewichten groeien.")
                    .font(.app(14))
                    .foregroundStyle(Color.mutedOnCream)
            }
        }
    }

    private var emptyPlans: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Nog geen schema's")
                .font(.app(20, .title3))
            Text("Maak een schema aan en voeg je oefeningen toe.")
                .font(.app(14))
                .foregroundStyle(Color.muted)
            Button("Naar instellingen") { router.path.append(Route.settings) }
                .buttonStyle(OutlineButtonStyle())
        }
        .padding(.vertical, 16)
    }
}

struct GrowthChart: View {
    let points: [Progression.GrowthPoint]

    var body: some View {
        Chart {
            ForEach(points) { point in
                LineMark(x: .value("Datum", point.date), y: .value("Groei", point.percent))
                    .foregroundStyle(Color.ink)
                    .lineStyle(StrokeStyle(lineWidth: 2, lineJoin: .round))
            }
            if let last = points.last {
                PointMark(x: .value("Datum", last.date), y: .value("Groei", last.percent))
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

/// Monday to Sunday of this week with a check under each training day.
struct WeekStrip: View {
    @Environment(Router.self) private var router
    let sessions: [WorkoutSession]

    private var days: [Date] {
        var calendar = Calendar(identifier: .gregorian)
        calendar.firstWeekday = 2
        let today = Calendar.current.startOfDay(for: .now)
        let start = calendar.dateInterval(of: .weekOfYear, for: today)?.start ?? today
        return (0..<7).compactMap { calendar.date(byAdding: .day, value: $0, to: start) }
    }

    private func sessionsOn(_ day: Date) -> [WorkoutSession] {
        sessions.filter { Calendar.current.isDate($0.date, inSameDayAs: day) }
    }

    var body: some View {
        let week = days
        let count = week.filter { !sessionsOn($0).isEmpty }.count
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                SectionLabel(text: "Deze week · \(count == 1 ? "1 training" : "\(count) trainingen")")
                Spacer()
                Button {
                    router.path.append(Route.history)
                } label: {
                    HStack(spacing: 2) {
                        Text("Geschiedenis")
                        Image(systemName: "chevron.right").font(.system(size: 11, weight: .semibold))
                    }
                    .font(.app(13, .footnote))
                    .frame(minHeight: 44)
                }
                .buttonStyle(.plain)
            }
            HStack(spacing: 6) {
                ForEach(week, id: \.self) { day in
                    dayView(day)
                        .frame(maxWidth: .infinity)
                }
            }
        }
    }

    @ViewBuilder
    private func dayView(_ day: Date) -> some View {
        let trained = sessionsOn(day)
        let isToday = Calendar.current.isDateInToday(day)
        let weekday = Calendar.current.component(.weekday, from: day)
        let number = Calendar.current.component(.day, from: day)
        VStack(spacing: 4) {
            Text(DutchDate.weekdays[weekday - 1])
                .font(.app(12, .caption))
                .foregroundStyle(Color.muted)
            let tile = Text("\(number)")
                .font(.app(15))
                .monospacedDigit()
                .frame(width: 40, height: 40)
                .background(trained.isEmpty ? Color.field : Color.outline,
                            in: RoundedRectangle(cornerRadius: 12))
                .overlay {
                    if isToday {
                        RoundedRectangle(cornerRadius: 12).stroke(Color.cream, lineWidth: 2)
                    }
                }
            if let first = trained.first {
                Button { router.path.append(Route.session(first)) } label: { tile }
                    .buttonStyle(.plain)
                    .accessibilityLabel("\(DutchDate.long(day)), getraind. Bekijk training")
            } else {
                tile.accessibilityLabel("\(DutchDate.long(day))\(isToday ? ", vandaag" : "")")
            }
            Image(systemName: "checkmark")
                .font(.system(size: 13, weight: .bold))
                .opacity(trained.isEmpty ? 0 : 1)
                .frame(height: 16)
                .accessibilityHidden(true)
        }
    }
}

/// Name, rep goal, weight and suggestion arrows.
struct ExerciseListRow: View {
    let exercise: Exercise

    var body: some View {
        let suggestion = Progression.suggestion(for: exercise)
        let goal = Progression.target(for: exercise)
        HStack(spacing: 10) {
            VStack(alignment: .leading, spacing: 2) {
                Text(exercise.name)
                    .font(.app(16))
                HStack(spacing: 4) {
                    Text("\(max(exercise.targetSets, 1)) × \(goal) reps")
                    if case .moreReps = suggestion {
                        Text("↑").foregroundStyle(Color.cream)
                    }
                }
                .font(.app(13, .footnote))
                .foregroundStyle(Color.muted)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            HStack(spacing: 4) {
                Text(exercise.weight.map { "\($0.kgString) kg" } ?? "–")
                    .monospacedDigit()
                switch suggestion {
                case .moreWeight: Text("↑")
                case .lessWeight: Text("↓")
                default: EmptyView()
                }
            }
            .font(.app(16))
            Image(systemName: "chevron.right")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(Color.muted)
        }
        .frame(minHeight: 56)
        .overlay(alignment: .bottom) { Hairline() }
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(exercise.name), \(max(exercise.targetSets, 1)) keer \(goal) reps, \(weightText(exercise.weight))")
        .accessibilityValue(suggestion.map(Progression.accessibilityText) ?? "")
        .accessibilityAddTraits(.isButton)
    }
}

import Foundation

/// Double progression with a rep goal.
///
/// Every exercise has a rep goal (`target`) inside its range, e.g. 8 to 12.
/// - All sets on the goal: suggest 1 rep more (after 1 session).
/// - All sets on the top of the range in 2 sessions: suggest 1 step heavier.
///   After the increase the goal starts at the bottom of the range again.
/// - Below the range in 2 sessions: suggest 1 step back.
/// Nothing changes by itself: the user confirms every suggestion.
/// Sessions marked as a heavy day don't count.
enum Progression {
    /// Sessions in a row at the top of the range before suggesting more weight.
    static let weightSessionsNeeded = 2
    /// Sessions in a row on the goal before suggesting 1 rep more.
    static let repSessionsNeeded = 1

    enum Suggestion: Equatable {
        case moreReps(Int)
        case moreWeight(Double)
        case lessWeight(Double)
    }

    // MARK: - Logs

    /// All logs of the exercise, newest first.
    static func logs(for exercise: Exercise) -> [ExerciseLog] {
        exercise.logs
            .filter { !$0.isDeleted }
            .sorted { $0.date > $1.date }
    }

    /// Logs that count for suggestions: not from a heavy day, newest first.
    static func countedLogs(for exercise: Exercise) -> [ExerciseLog] {
        logs(for: exercise).filter { !($0.session?.isHeavyDay ?? false) }
    }

    /// Counted logs at the current working weight, newest first.
    static func logsAtWeight(_ exercise: Exercise) -> [ExerciseLog] {
        countedLogs(for: exercise).filter { $0.weight == exercise.weight }
    }

    // MARK: - Rep goal

    static func range(_ exercise: Exercise) -> ClosedRange<Int> {
        let lo = max(1, exercise.repMin)
        return lo...max(lo, exercise.repMax)
    }

    /// The current rep goal. Without a stored goal it is derived from the
    /// latest session at this weight, so existing data gets a sensible start.
    static func target(for exercise: Exercise) -> Int {
        let r = range(exercise)
        if let stored = exercise.targetReps {
            return min(max(stored, r.lowerBound), r.upperBound)
        }
        if let last = logsAtWeight(exercise).first, let lowest = last.reps.min() {
            return min(max(lowest, r.lowerBound), r.upperBound)
        }
        return r.lowerBound
    }

    private static func allSets(_ log: ExerciseLog, _ exercise: Exercise, atLeast reps: Int) -> Bool {
        !log.reps.isEmpty
            && log.reps.count >= max(exercise.targetSets, 1)
            && log.reps.allSatisfy { $0 >= reps }
    }

    private static func belowRange(_ log: ExerciseLog, _ exercise: Exercise) -> Bool {
        log.reps.contains { $0 < range(exercise).lowerBound }
    }

    // MARK: - Suggestions

    static func suggestion(for exercise: Exercise) -> Suggestion? {
        let r = range(exercise)
        let atWeight = logsAtWeight(exercise)
        let goal = target(for: exercise)

        if let weight = exercise.weight {
            let recent = Array(atWeight.prefix(weightSessionsNeeded))
            if recent.count == weightSessionsNeeded {
                if recent.allSatisfy({ allSets($0, exercise, atLeast: r.upperBound) }) {
                    return .moreWeight(weight + exercise.increment)
                }
                if recent.allSatisfy({ belowRange($0, exercise) }) {
                    return .lessWeight(max(0, weight - exercise.increment))
                }
            }
        }

        if goal < r.upperBound {
            let recent = Array(atWeight.prefix(repSessionsNeeded))
            if recent.count == repSessionsNeeded,
               recent.allSatisfy({ allSets($0, exercise, atLeast: goal) }) {
                return .moreReps(goal + 1)
            }
        }
        return nil
    }

    static func apply(_ suggestion: Suggestion, to exercise: Exercise) {
        switch suggestion {
        case .moreReps(let reps):
            exercise.targetReps = reps
        case .moreWeight(let weight):
            exercise.weight = weight
            exercise.lastIncreaseDate = .now
            exercise.targetReps = range(exercise).lowerBound
        case .lessWeight(let weight):
            exercise.weight = weight
            exercise.targetReps = range(exercise).lowerBound
        }
    }

    /// Button text for a suggestion.
    static func actionTitle(_ suggestion: Suggestion) -> String {
        switch suggestion {
        case .moreReps(let reps): return "Doel naar \(reps)"
        case .moreWeight(let weight): return "Naar \(weightText(weight))"
        case .lessWeight(let weight): return "Terug naar \(weightText(weight))"
        }
    }

    /// Short reason shown next to the button.
    static func reason(_ suggestion: Suggestion, _ exercise: Exercise) -> String {
        let sets = max(exercise.targetSets, 1)
        switch suggestion {
        case .moreReps:
            return "Vorige keer \(sets) × \(target(for: exercise)) gehaald"
        case .moreWeight:
            return "\(weightSessionsNeeded)× \(sets) × \(range(exercise).upperBound) gehaald"
        case .lessWeight:
            return "\(weightSessionsNeeded)× onder de \(range(exercise).lowerBound) reps"
        }
    }

    /// What it takes for the next suggestion.
    static func hint(for exercise: Exercise) -> String {
        let goal = target(for: exercise)
        let sets = max(exercise.targetSets, 1)
        let top = range(exercise).upperBound
        if goal >= top {
            return exercise.weight == nil
                ? "Je zit bovenin je bereik."
                : "\(weightSessionsNeeded) trainingen \(sets) × \(top)? Dan stelt de app meer gewicht voor."
        }
        return "Alle sets op \(goal)? Dan stelt de app \(goal + 1) voor."
    }

    /// Accessibility text for the arrows in lists.
    static func accessibilityText(_ suggestion: Suggestion) -> String {
        switch suggestion {
        case .moreReps(let reps): return "Voorstel: repdoel naar \(reps)"
        case .moreWeight(let weight): return "Voorstel: gewicht naar \(weightText(weight))"
        case .lessWeight(let weight): return "Voorstel: gewicht terug naar \(weightText(weight))"
        }
    }

    // MARK: - Growth

    struct GrowthPoint: Identifiable {
        let date: Date
        let percent: Double
        var id: Date { date }
    }

    /// Average growth of the working weight over all exercises, in percent,
    /// per training day.
    static func growthSeries(_ exercises: [Exercise]) -> [GrowthPoint] {
        let perExercise: [[ExerciseLog]] = exercises.map { exercise in
            logs(for: exercise).filter { ($0.weight ?? 0) > 0 }.sorted { $0.date < $1.date }
        }.filter { !$0.isEmpty }
        let dates = Set(perExercise.flatMap { $0.map { Calendar.current.startOfDay(for: $0.date) } }).sorted()

        return dates.compactMap { day in
            let end = Calendar.current.date(byAdding: .day, value: 1, to: day) ?? day
            let ratios: [Double] = perExercise.compactMap { list in
                guard let first = list.first?.weight,
                      let latest = list.last(where: { $0.date < end })?.weight else { return nil }
                return latest / first - 1
            }
            guard !ratios.isEmpty else { return nil }
            return GrowthPoint(date: day, percent: ratios.reduce(0, +) / Double(ratios.count) * 100)
        }
    }
}

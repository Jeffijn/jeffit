import Foundation

/// Double progression: stay at a weight until you hit the top of the rep range
/// on every set, with good technique, in two sessions in a row. Then go up one
/// small step and build the reps back up from the bottom of the range.
enum Progression {
    /// Sessions in a row at the top of the range before suggesting an increase.
    static let sessionsNeeded = 2

    static func logs(for exercise: Exercise, extra: ExerciseLog? = nil) -> [ExerciseLog] {
        var all = exercise.logs.filter { !$0.isDeleted }
        if let extra, !all.contains(where: { $0 === extra }) {
            all.append(extra)
        }
        return all.sorted { $0.date > $1.date }
    }

    static func lastLog(for exercise: Exercise) -> ExerciseLog? {
        logs(for: exercise).first
    }

    static func hitTop(_ log: ExerciseLog, _ exercise: Exercise) -> Bool {
        log.techniqueGood
            && !log.reps.isEmpty
            && log.reps.count >= exercise.targetSets
            && log.reps.allSatisfy { $0 >= exercise.repMax }
    }

    static func struggled(_ log: ExerciseLog, _ exercise: Exercise) -> Bool {
        !log.techniqueGood || log.reps.contains { $0 < exercise.repMin }
    }

    /// Works out the new status after a session. `extra` is a log that may not
    /// be in `exercise.logs` yet.
    static func evaluate(_ exercise: Exercise, extra: ExerciseLog? = nil) -> ProgressStatus {
        guard exercise.weight != nil else { return .steady }
        let atWeight = logs(for: exercise, extra: extra).filter { $0.weight == exercise.weight }
        guard let latest = atWeight.first else { return exercise.status }

        let recent = Array(atWeight.prefix(sessionsNeeded))
        let topStreak = recent.count == sessionsNeeded && recent.allSatisfy { hitTop($0, exercise) }

        if hitTop(latest, exercise) && (topStreak || exercise.status == .readyToIncrease) {
            return .readyToIncrease
        }
        if recent.count == sessionsNeeded && recent.allSatisfy({ struggled($0, exercise) }) {
            return .tooHeavy
        }
        if exercise.status == .justIncreased && !hitTop(latest, exercise) {
            return .justIncreased
        }
        return .steady
    }

    static func nextWeight(_ exercise: Exercise) -> Double? {
        exercise.weight.map { $0 + exercise.increment }
    }

    static func previousWeight(_ exercise: Exercise) -> Double? {
        exercise.weight.map { max(0, $0 - exercise.increment) }
    }

    static func increase(_ exercise: Exercise) {
        guard let next = nextWeight(exercise) else { return }
        exercise.weight = next
        exercise.lastIncreaseDate = .now
        exercise.status = .justIncreased
    }

    static func decrease(_ exercise: Exercise) {
        guard let previous = previousWeight(exercise) else { return }
        exercise.weight = previous
        exercise.status = .steady
    }

    /// Short advice for the current session.
    static func target(for exercise: Exercise) -> String {
        let sets = exercise.targetSets
        let lo = exercise.repMin
        let hi = exercise.repMax
        guard exercise.weight != nil else {
            return "Nog geen startgewicht. Kies een gewicht waarmee je \(sets)×\(hi) netjes haalt."
        }
        switch exercise.status {
        case .steady:
            return "Doel: \(sets)×\(hi) met goede techniek. \(sessionsNeeded)× gehaald = tijd voor meer gewicht."
        case .justIncreased:
            return "📈 Net verhoogd: \(lo) tot \(hi) reps per set is goed. Bouw rustig op naar \(sets)×\(hi)."
        case .readyToIncrease:
            return "⬆️? Je haalt \(sets)×\(hi) met goede techniek. Probeer +\(exercise.increment.kgString) kg."
        case .tooHeavy:
            return "⚠️ Vaker onder \(lo) reps of matige techniek. Overweeg −\(exercise.increment.kgString) kg."
        }
    }

    static func previousText(for exercise: Exercise) -> String? {
        guard let last = lastLog(for: exercise) else { return nil }
        let date = last.date.formatted(.dateTime.day().month(.abbreviated))
        let tech = last.techniqueGood ? "" : " (techniek matig)"
        return "Vorige keer (\(date)): \(weightText(last.weight)) × \(last.repsText)\(tech)"
    }
}

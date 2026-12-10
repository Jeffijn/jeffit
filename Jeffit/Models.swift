import Foundation
import SwiftData

/// Where an exercise stands in its progressive-overload cycle.
enum ProgressStatus: String, Codable, CaseIterable, Identifiable {
    case steady          // working towards the top of the rep range
    case readyToIncrease // ⬆️? hit the top of the range with good technique
    case justIncreased   // 📈 weight just went up, lower reps are fine
    case tooHeavy        // ⚠️ repeatedly below the range or bad technique

    var id: String { rawValue }

    var badge: String? {
        switch self {
        case .steady: return nil
        case .readyToIncrease: return "⬆️?"
        case .justIncreased: return "📈"
        case .tooHeavy: return "⚠️"
        }
    }

    var label: String {
        switch self {
        case .steady: return "Opbouwen"
        case .readyToIncrease: return "⬆️? Misschien hoger"
        case .justIncreased: return "📈 Net verhoogd"
        case .tooHeavy: return "⚠️ Te zwaar?"
        }
    }
}

@Model
final class WorkoutPlan {
    var name: String
    var order: Int
    var note: String

    @Relationship(deleteRule: .cascade, inverse: \Exercise.plan)
    var exercises: [Exercise] = []

    init(name: String, order: Int, note: String = "") {
        self.name = name
        self.order = order
        self.note = note
    }

    var sortedExercises: [Exercise] {
        exercises.filter { !$0.isDeleted }.sorted { $0.order < $1.order }
    }
}

@Model
final class Exercise {
    var name: String
    var order: Int
    /// Current working weight in kg. nil = no starting weight yet.
    var weight: Double?
    /// How much to add when increasing (kg).
    var increment: Double
    var targetSets: Int
    var repMin: Int
    var repMax: Int
    var statusRaw: String
    var lastIncreaseDate: Date? = nil
    var notes: String
    /// Current rep goal within repMin...repMax. nil = derive it from the logs
    /// (see Progression.target). Added later, so it must stay optional.
    var targetReps: Int? = nil

    var plan: WorkoutPlan?

    @Relationship(deleteRule: .nullify, inverse: \ExerciseLog.exercise)
    var logs: [ExerciseLog] = []

    init(name: String,
         order: Int,
         weight: Double?,
         increment: Double = 2.5,
         targetSets: Int = 3,
         repMin: Int = 8,
         repMax: Int = 12,
         status: ProgressStatus = .steady) {
        self.name = name
        self.order = order
        self.weight = weight
        self.increment = increment
        self.targetSets = targetSets
        self.repMin = repMin
        self.repMax = repMax
        self.statusRaw = status.rawValue
        self.notes = ""
    }

    var status: ProgressStatus {
        get { ProgressStatus(rawValue: statusRaw) ?? .steady }
        set { statusRaw = newValue.rawValue }
    }
}

@Model
final class WorkoutSession {
    var date: Date
    var planName: String
    /// A tired day: this session does not count towards suggestions.
    var isHeavyDay: Bool = false

    @Relationship(deleteRule: .cascade, inverse: \ExerciseLog.session)
    var logs: [ExerciseLog] = []

    init(date: Date, planName: String) {
        self.date = date
        self.planName = planName
    }

    var sortedLogs: [ExerciseLog] {
        logs.filter { !$0.isDeleted }.sorted { $0.order < $1.order }
    }
}

@Model
final class ExerciseLog {
    var exerciseName: String
    var order: Int
    var weight: Double?
    var reps: [Int]
    var techniqueGood: Bool
    var date: Date

    var exercise: Exercise?
    var session: WorkoutSession?

    init(exerciseName: String, order: Int, weight: Double?, reps: [Int], techniqueGood: Bool, date: Date) {
        self.exerciseName = exerciseName
        self.order = order
        self.weight = weight
        self.reps = reps
        self.techniqueGood = techniqueGood
        self.date = date
    }

    var totalReps: Int { reps.reduce(0, +) }
    var volume: Double { (weight ?? 0) * Double(totalReps) }
    var repsText: String { reps.map(String.init).joined(separator: ", ") }
}

// MARK: - Formatting helpers

let dutch = Locale(identifier: "nl_NL")

extension Double {
    var kgString: String { formatted(.number.precision(.fractionLength(0...2)).locale(dutch)) }
}

func weightText(_ weight: Double?) -> String {
    guard let weight else { return "zonder gewicht" }
    return "\(weight.kgString) kg"
}

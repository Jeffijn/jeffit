import Foundation
import SwiftData

/// Fills the app with the two current schemas on first launch.
enum SeedData {
    private static let key = "jeffit.didSeed.v1"

    private struct Item {
        let name: String
        let weight: Double?
        let increment: Double
        let status: ProgressStatus
    }

    static func seedIfNeeded(_ context: ModelContext) {
        guard !UserDefaults.standard.bool(forKey: key) else { return }
        let count = (try? context.fetchCount(FetchDescriptor<WorkoutPlan>())) ?? 0
        if count == 0 {
            seed(context)
        }
        UserDefaults.standard.set(true, forKey: key)
    }

    private static func seed(_ context: ModelContext) {
        let warmup = "Warming-up: roeien, 7 min"

        let schemaA: [Item] = [
            Item(name: "Incline dumbbell press", weight: 22, increment: 2, status: .steady),
            Item(name: "Lat pulldown", weight: 41, increment: 2.5, status: .readyToIncrease),
            Item(name: "Pec-fly (machine)", weight: 59, increment: 2.5, status: .justIncreased),
            Item(name: "Lateral raise", weight: 8, increment: 1, status: .readyToIncrease),
            Item(name: "Arm strekken staand", weight: 18, increment: 2.5, status: .steady),
        ]
        let schemaB: [Item] = [
            Item(name: "Converging chest press", weight: 45, increment: 2.5, status: .readyToIncrease),
            Item(name: "Chest-supported row", weight: 36, increment: 2.5, status: .steady),
            Item(name: "Pec-fly (machine)", weight: 52, increment: 2.5, status: .readyToIncrease),
            Item(name: "Face pull", weight: 18, increment: 2.5, status: .steady),
            Item(name: "Hanging knee raise of cable crunch", weight: nil, increment: 2.5, status: .steady),
        ]

        for (planIndex, (name, items)) in [("Schema A", schemaA), ("Schema B", schemaB)].enumerated() {
            let plan = WorkoutPlan(name: name, order: planIndex, note: warmup)
            context.insert(plan)
            for (index, item) in items.enumerated() {
                let exercise = Exercise(name: item.name,
                                        order: index,
                                        weight: item.weight,
                                        increment: item.increment,
                                        status: item.status)
                if item.status == .justIncreased {
                    exercise.lastIncreaseDate = .now
                }
                context.insert(exercise)
                exercise.plan = plan
            }
        }
        try? context.save()
    }
}

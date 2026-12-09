import SwiftUI
import SwiftData

struct PlansView: View {
    @Environment(\.modelContext) private var context
    @Query(sort: \WorkoutPlan.order) private var plans: [WorkoutPlan]
    @State private var activePlan: WorkoutPlan?

    var body: some View {
        NavigationStack {
            List {
                ForEach(plans) { plan in
                    Section {
                        if !plan.note.isEmpty {
                            Label(plan.note, systemImage: "figure.rower")
                                .font(.subheadline)
                                .foregroundStyle(Color.secondary)
                        }
                        ForEach(plan.sortedExercises) { exercise in
                            NavigationLink(value: exercise) {
                                ExerciseRow(exercise: exercise)
                            }
                        }
                        Button {
                            activePlan = plan
                        } label: {
                            Label("Start training", systemImage: "play.fill")
                                .fontWeight(.semibold)
                        }
                        NavigationLink(value: plan) {
                            Label("Schema bewerken", systemImage: "pencil")
                        }
                    } header: {
                        Text(plan.name)
                            .font(.title3.bold())
                            .foregroundStyle(Color.primary)
                            .textCase(nil)
                    }
                }
            }
            .navigationTitle("Jeffit")
            .navigationDestination(for: Exercise.self) { exercise in
                ExerciseDetailView(exercise: exercise)
            }
            .navigationDestination(for: WorkoutPlan.self) { plan in
                PlanEditView(plan: plan)
            }
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    Button(action: addPlan) {
                        Image(systemName: "plus")
                    }
                }
            }
            .fullScreenCover(item: $activePlan) { plan in
                WorkoutView(plan: plan)
            }
            .overlay {
                if plans.isEmpty {
                    ContentUnavailableView("Nog geen schema's",
                                           systemImage: "dumbbell",
                                           description: Text("Tik op + om een schema toe te voegen."))
                }
            }
        }
    }

    private func addPlan() {
        let order = (plans.map(\.order).max() ?? -1) + 1
        let plan = WorkoutPlan(name: "Schema \(plans.count + 1)", order: order)
        context.insert(plan)
    }
}

struct ExerciseRow: View {
    let exercise: Exercise

    var body: some View {
        HStack {
            Text(exercise.name)
            Spacer()
            Text(weightText(exercise.weight))
                .monospacedDigit()
                .foregroundStyle(Color.secondary)
            if exercise.weight != nil, let badge = exercise.status.badge {
                Text(badge)
            }
        }
    }
}

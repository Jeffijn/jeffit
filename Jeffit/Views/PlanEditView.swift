import SwiftUI
import SwiftData

struct PlanEditView: View {
    @Bindable var plan: WorkoutPlan

    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss

    @State private var newName = ""
    @State private var showAdd = false
    @State private var confirmDelete = false

    var body: some View {
        List {
            Section("Schema") {
                TextField("Naam", text: $plan.name)
                TextField("Warming-up of notitie", text: $plan.note, axis: .vertical)
            }
            Section {
                ForEach(plan.sortedExercises) { exercise in
                    NavigationLink(value: exercise) {
                        ExerciseRow(exercise: exercise)
                    }
                }
                .onDelete(perform: deleteExercises)
                .onMove(perform: moveExercises)
                Button {
                    newName = ""
                    showAdd = true
                } label: {
                    Label("Oefening toevoegen", systemImage: "plus")
                }
            } header: {
                Text("Oefeningen")
            } footer: {
                Text("Tik op Wijzig om te verslepen of te verwijderen. Geschiedenis blijft bewaard.")
            }
            Section {
                Button("Schema verwijderen", role: .destructive) {
                    confirmDelete = true
                }
            }
        }
        .navigationTitle(plan.name)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { EditButton() }
        .alert("Nieuwe oefening", isPresented: $showAdd) {
            TextField("Naam", text: $newName)
            Button("Annuleer", role: .cancel) {}
            Button("Voeg toe", action: addExercise)
        }
        .confirmationDialog("Schema verwijderen?", isPresented: $confirmDelete, titleVisibility: .visible) {
            Button("Verwijder", role: .destructive, action: deletePlan)
        } message: {
            Text("Je trainingsgeschiedenis blijft bewaard.")
        }
    }

    private func addExercise() {
        let name = newName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else { return }
        let order = (plan.sortedExercises.map(\.order).max() ?? -1) + 1
        let exercise = Exercise(name: name, order: order, weight: nil)
        context.insert(exercise)
        exercise.plan = plan
    }

    private func deleteExercises(_ offsets: IndexSet) {
        let list = plan.sortedExercises
        for index in offsets {
            context.delete(list[index])
        }
    }

    private func moveExercises(_ source: IndexSet, _ destination: Int) {
        var list = plan.sortedExercises
        list.move(fromOffsets: source, toOffset: destination)
        for (index, exercise) in list.enumerated() {
            exercise.order = index
        }
    }

    private func deletePlan() {
        let target = plan
        dismiss()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
            context.delete(target)
            try? context.save()
        }
    }
}

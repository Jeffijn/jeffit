import SwiftUI
import SwiftData

private struct DraftEntry: Identifiable {
    let id = UUID()
    let exercise: Exercise
    var weight: Double?
    var reps: [Int]
    var techniqueGood = true
    var included = true
}

struct WorkoutView: View {
    let plan: WorkoutPlan

    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss

    @State private var entries: [DraftEntry] = []
    @State private var confirmCancel = false
    @State private var summary = ""
    @State private var showSummary = false

    var body: some View {
        NavigationStack {
            Form {
                if !plan.note.isEmpty {
                    Section {
                        Label(plan.note, systemImage: "figure.rower")
                    }
                }
                ForEach($entries) { $entry in
                    exerciseSection($entry)
                }
            }
            .navigationTitle(plan.name)
            .navigationBarTitleDisplayMode(.inline)
            .scrollDismissesKeyboard(.interactively)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Stop") { confirmCancel = true }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Opslaan", action: save)
                        .fontWeight(.semibold)
                }
            }
            .confirmationDialog("Training stoppen zonder op te slaan?",
                                isPresented: $confirmCancel,
                                titleVisibility: .visible) {
                Button("Niet opslaan", role: .destructive) { dismiss() }
                Button("Doorgaan", role: .cancel) {}
            }
            .alert("Training opgeslagen 💪", isPresented: $showSummary) {
                Button("Top") { dismiss() }
            } message: {
                Text(summary)
            }
            .onAppear {
                if entries.isEmpty {
                    entries = plan.sortedExercises.map(makeDraft)
                }
            }
        }
    }

    @ViewBuilder
    private func exerciseSection(_ entry: Binding<DraftEntry>) -> some View {
        let exercise = entry.wrappedValue.exercise
        Section {
            Toggle("Gedaan", isOn: entry.included)
            if entry.wrappedValue.included {
                HStack {
                    Text("Gewicht")
                    Spacer()
                    TextField("–", value: entry.weight, format: .number)
                        .keyboardType(.decimalPad)
                        .multilineTextAlignment(.trailing)
                        .frame(maxWidth: 90)
                    Text("kg").foregroundStyle(Color.secondary)
                }
                if exercise.status == .readyToIncrease,
                   let current = entry.wrappedValue.weight,
                   current == exercise.weight {
                    Button {
                        entry.wrappedValue.weight = current + exercise.increment
                    } label: {
                        Label("Verhoog naar \(weightText(current + exercise.increment))",
                              systemImage: "arrow.up.circle.fill")
                    }
                }
                ForEach(entry.wrappedValue.reps.indices, id: \.self) { index in
                    Stepper(value: repBinding(entry, index), in: 0...50) {
                        HStack {
                            Text("Set \(index + 1)")
                            Spacer()
                            Text("\(repValue(entry.wrappedValue, index)) reps")
                                .monospacedDigit()
                                .foregroundStyle(Color.secondary)
                        }
                    }
                }
                HStack {
                    Button {
                        let last = entry.wrappedValue.reps.last ?? exercise.repMax
                        entry.wrappedValue.reps.append(last)
                    } label: {
                        Label("Set", systemImage: "plus")
                    }
                    .buttonStyle(.borderless)
                    Spacer()
                    Button {
                        if entry.wrappedValue.reps.count > 1 {
                            entry.wrappedValue.reps.removeLast()
                        }
                    } label: {
                        Label("Set", systemImage: "minus")
                    }
                    .buttonStyle(.borderless)
                    .disabled(entry.wrappedValue.reps.count <= 1)
                }
                Toggle("Techniek was goed", isOn: entry.techniqueGood)
            }
        } header: {
            HStack {
                Text(exercise.name)
                if let badge = exercise.status.badge, exercise.weight != nil {
                    Text(badge)
                }
            }
        } footer: {
            VStack(alignment: .leading, spacing: 4) {
                Text(Progression.target(for: exercise))
                if let previous = Progression.previousText(for: exercise) {
                    Text(previous)
                }
            }
        }
    }

    private func repValue(_ entry: DraftEntry, _ index: Int) -> Int {
        index < entry.reps.count ? entry.reps[index] : 0
    }

    private func repBinding(_ entry: Binding<DraftEntry>, _ index: Int) -> Binding<Int> {
        Binding(
            get: { repValue(entry.wrappedValue, index) },
            set: { newValue in
                if index < entry.wrappedValue.reps.count {
                    entry.wrappedValue.reps[index] = newValue
                }
            }
        )
    }

    private func makeDraft(_ exercise: Exercise) -> DraftEntry {
        let sets = max(exercise.targetSets, 1)
        let reps: [Int]
        if let last = Progression.lastLog(for: exercise),
           last.weight == exercise.weight,
           last.reps.count == sets {
            reps = last.reps
        } else {
            let start = exercise.status == .justIncreased ? exercise.repMin : exercise.repMax
            reps = Array(repeating: start, count: sets)
        }
        return DraftEntry(exercise: exercise, weight: exercise.weight, reps: reps)
    }

    private func save() {
        let now = Date()
        let session = WorkoutSession(date: now, planName: plan.name)
        context.insert(session)

        var ready: [String] = []
        var heavy: [String] = []

        for (index, entry) in entries.enumerated() where entry.included {
            let exercise = entry.exercise

            // Weight changed during the session: treat a higher weight as an increase.
            if entry.weight != exercise.weight {
                if let new = entry.weight, let old = exercise.weight, new > old {
                    exercise.lastIncreaseDate = now
                    exercise.status = .justIncreased
                } else {
                    exercise.status = .steady
                }
                exercise.weight = entry.weight
            }

            let log = ExerciseLog(exerciseName: exercise.name,
                                  order: index,
                                  weight: entry.weight,
                                  reps: entry.reps,
                                  techniqueGood: entry.techniqueGood,
                                  date: now)
            context.insert(log)
            log.session = session
            log.exercise = exercise

            let status = Progression.evaluate(exercise, extra: log)
            exercise.status = status
            if status == .readyToIncrease { ready.append(exercise.name) }
            if status == .tooHeavy { heavy.append(exercise.name) }
        }

        try? context.save()

        var lines: [String] = []
        if !ready.isEmpty { lines.append("⬆️? Volgende keer misschien hoger: " + ready.joined(separator: ", ")) }
        if !heavy.isEmpty { lines.append("⚠️ Let op techniek of ga iets lichter: " + heavy.joined(separator: ", ")) }
        if lines.isEmpty { lines.append("Gewoon zo doorgaan. Consistentie wint.") }
        summary = lines.joined(separator: "\n\n")
        showSummary = true
    }
}

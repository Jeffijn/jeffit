import SwiftUI
import SwiftData

/// Schemas and their exercises.
struct SettingsView: View {
    @Environment(\.modelContext) private var context
    @Environment(Router.self) private var router
    @Query(sort: \WorkoutPlan.order) private var plans: [WorkoutPlan]
    @AppStorage("selectedPlan") private var selectedPlan = 0
    @State private var confirmDelete = false

    private var plan: WorkoutPlan? {
        plans.isEmpty ? nil : plans[min(max(selectedPlan, 0), plans.count - 1)]
    }

    var body: some View {
        Page {
            CreamHeader {
                BackButton()
                Spacer()
            } content: {
                HeaderTitle(text: "Instellingen")
            }
        } content: {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(spacing: 8) {
                        if !plans.isEmpty {
                            PlanPicker(plans: plans, selection: $selectedPlan)
                        }
                        RoundButton(systemImage: "plus", label: "Schema toevoegen", action: addPlan)
                            .frame(maxWidth: plans.isEmpty ? .infinity : nil, alignment: .leading)
                    }
                    if let plan {
                        PlanFields(plan: plan)
                        SectionLabel(text: "Oefeningen").padding(.top, 16)
                        ForEach(plan.sortedExercises) { exercise in
                            Button {
                                router.path.append(Route.exerciseSettings(exercise))
                            } label: {
                                settingsRow(exercise)
                            }
                            .buttonStyle(.plain)
                        }
                        Button { addExercise(to: plan) } label: {
                            Label("Oefening toevoegen", systemImage: "plus")
                                .font(.app(16))
                                .frame(maxWidth: .infinity, minHeight: 52, alignment: .leading)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        Button("Schema verwijderen") { confirmDelete = true }
                            .font(.app(15))
                            .foregroundStyle(Color.danger)
                            .frame(maxWidth: .infinity, minHeight: 44)
                            .padding(.top, 24)
                    }
                }
                .padding(.horizontal, 24)
                .padding(.vertical, 16)
            }
            .scrollDismissesKeyboard(.interactively)
        }
        .confirmationDialog("\(plan?.name ?? "Schema") verwijderen?",
                            isPresented: $confirmDelete,
                            titleVisibility: .visible) {
            Button("Verwijderen", role: .destructive, action: deletePlan)
        } message: {
            Text("De oefeningen van dit schema verdwijnen. Je trainingsgeschiedenis blijft bewaard.")
        }
    }

    private func settingsRow(_ exercise: Exercise) -> some View {
        let range = Progression.range(exercise)
        let weightPart = exercise.weight == nil ? "zonder gewicht" : "stap \(weightText(exercise.increment))"
        return HStack(spacing: 10) {
            VStack(alignment: .leading, spacing: 1) {
                Text(exercise.name).font(.app(16))
                Text("\(max(exercise.targetSets, 1)) sets · \(range.lowerBound) tot \(range.upperBound) reps · \(weightPart)")
                    .font(.app(13, .footnote))
                    .foregroundStyle(Color.muted)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Image(systemName: "chevron.right")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(Color.muted)
        }
        .frame(minHeight: 52)
        .overlay(alignment: .bottom) { Hairline() }
        .contentShape(Rectangle())
    }

    private func addPlan() {
        let order = (plans.map(\.order).max() ?? -1) + 1
        let letter = String(UnicodeScalar(UInt8(65 + min(plans.count, 25))))
        let plan = WorkoutPlan(name: "Schema \(letter)", order: order)
        context.insert(plan)
        try? context.save()
        selectedPlan = plans.count
    }

    private func addExercise(to plan: WorkoutPlan) {
        let order = (plan.sortedExercises.map(\.order).max() ?? -1) + 1
        let exercise = Exercise(name: "Nieuwe oefening", order: order, weight: nil)
        context.insert(exercise)
        exercise.plan = plan
        try? context.save()
        router.path.append(Route.exerciseSettings(exercise))
    }

    private func deletePlan() {
        guard let plan else { return }
        context.delete(plan)
        try? context.save()
        selectedPlan = 0
    }
}

private struct PlanFields: View {
    @Bindable var plan: WorkoutPlan

    var body: some View {
        VStack(spacing: 0) {
            field("Naam", text: $plan.name)
            field("Warming-up", text: $plan.note)
        }
        .padding(.top, 12)
    }

    private func field(_ label: String, text: Binding<String>) -> some View {
        HStack(spacing: 12) {
            Text(label).font(.app(16))
            TextField(label, text: text, prompt: Text("–").foregroundStyle(Color.muted))
                .font(.app(16))
                .multilineTextAlignment(.trailing)
                .frame(minHeight: 44)
        }
        .frame(minHeight: 48)
        .overlay(alignment: .bottom) { Hairline() }
    }
}

/// Name, sets, rep range, step size and notes of one exercise.
struct ExerciseSettingsView: View {
    @Bindable var exercise: Exercise
    @Environment(\.modelContext) private var context
    @Environment(Router.self) private var router
    @State private var confirmDelete = false

    private let steps: [Double] = [1, 2, 2.5, 5]

    var body: some View {
        Page {
            CreamHeader {
                BackButton()
                Spacer()
            } content: {
                if let plan = exercise.plan {
                    HeaderCaption(text: plan.name)
                }
                HeaderTitle(text: exercise.name.isEmpty ? "Oefening" : exercise.name, size: 26)
            }
        } content: {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    SectionLabel(text: "Naam")
                    TextField("Naam", text: $exercise.name, prompt: Text("Naam van de oefening").foregroundStyle(Color.muted))
                        .font(.app(16))
                        .padding(.horizontal, 16)
                        .frame(minHeight: 48)
                        .background(Color.field, in: RoundedRectangle(cornerRadius: 14))
                        .padding(.top, 8)

                    Button {
                        router.path.append(Route.exercise(exercise))
                    } label: {
                        HStack {
                            Text("Progressie en geschiedenis").font(.app(16))
                            Spacer()
                            Image(systemName: "chevron.right")
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundStyle(Color.muted)
                        }
                        .frame(minHeight: 56)
                        .overlay(alignment: .bottom) { Hairline() }
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .padding(.top, 12)

                    weightRow
                    counter("Sets", value: exercise.targetSets, range: 1...10) { exercise.targetSets = $0 }

                    SectionLabel(text: "Repbereik").padding(.top, 20)
                    counter("Minimaal", value: exercise.repMin, range: 1...exercise.repMax) { exercise.repMin = $0 }
                    counter("Maximaal", value: exercise.repMax, range: exercise.repMin...30) { exercise.repMax = $0 }

                    SectionLabel(text: "Stapgrootte").padding(.top, 20)
                    Text("Zoveel kg gaat erbij of eraf met + en − bij het gewicht.")
                        .font(.app(13, .footnote))
                        .foregroundStyle(Color.muted)
                        .padding(.top, 2)
                    stepChips.padding(.top, 10)

                    SectionLabel(text: "Notities").padding(.top, 20)
                    TextField("Notities", text: $exercise.notes, prompt: Text("Stoelhoogte, grip, ...").foregroundStyle(Color.muted), axis: .vertical)
                        .font(.app(16))
                        .padding(12)
                        .frame(minHeight: 48)
                        .background(Color.field, in: RoundedRectangle(cornerRadius: 14))
                        .padding(.top, 8)

                    Button("Oefening verwijderen") { confirmDelete = true }
                        .font(.app(15))
                        .foregroundStyle(Color.danger)
                        .frame(maxWidth: .infinity, minHeight: 48)
                        .padding(.top, 24)
                }
                .padding(.horizontal, 24)
                .padding(.vertical, 20)
            }
            .scrollDismissesKeyboard(.interactively)
        }
        .confirmationDialog("\(exercise.name) verwijderen?",
                            isPresented: $confirmDelete,
                            titleVisibility: .visible) {
            Button("Verwijderen", role: .destructive) {
                let target = exercise
                router.remove { $0 == .exercise(target) || $0 == .exerciseSettings(target) }
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
                    context.delete(target)
                    try? context.save()
                }
            }
        } message: {
            Text("Je trainingsgeschiedenis van deze oefening blijft bewaard.")
        }
    }

    private var weightRow: some View {
        HStack(spacing: 12) {
            Text("Gewicht").font(.app(16))
            TextField("Gewicht", value: $exercise.weight, format: .number.locale(dutch), prompt: Text("geen").foregroundStyle(Color.muted))
                .font(.app(16))
                .keyboardType(.decimalPad)
                .multilineTextAlignment(.trailing)
                .frame(minHeight: 44)
            Text("kg").font(.app(16)).foregroundStyle(Color.muted)
        }
        .frame(minHeight: 56)
        .overlay(alignment: .bottom) { Hairline() }
    }

    private func counter(_ label: String, value: Int, range: ClosedRange<Int>, set: @escaping (Int) -> Void) -> some View {
        HStack(spacing: 8) {
            Text(label)
                .font(.app(16))
                .frame(maxWidth: .infinity, alignment: .leading)
            RoundButton(systemImage: "minus", label: "\(label) lager") {
                set(max(range.lowerBound, value - 1))
            }
            Text("\(value)")
                .font(.app(18, .title3))
                .monospacedDigit()
                .frame(minWidth: 40)
                .accessibilityLabel("\(label): \(value)")
            RoundButton(systemImage: "plus", label: "\(label) hoger") {
                set(min(range.upperBound, value + 1))
            }
        }
        .frame(minHeight: 56)
        .overlay(alignment: .bottom) { Hairline() }
    }

    private var stepChips: some View {
        let options = steps.contains(exercise.increment) ? steps : (steps + [exercise.increment]).sorted()
        return HStack(spacing: 8) {
            ForEach(options, id: \.self) { step in
                let selected = exercise.increment == step
                Button {
                    exercise.increment = step
                } label: {
                    Text(weightText(step))
                        .font(.app(14))
                        .foregroundStyle(selected ? Color.ink : Color.cream)
                        .frame(maxWidth: .infinity, minHeight: 44)
                        .background {
                            if selected {
                                Capsule().fill(Color.cream)
                            } else {
                                Capsule().strokeBorder(Color.outline, lineWidth: 1)
                            }
                        }
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(selected ? .isSelected : [])
            }
        }
    }
}

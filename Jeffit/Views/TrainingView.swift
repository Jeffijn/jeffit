import SwiftUI
import SwiftData

/// One exercise of the training in progress. Only saved when the training
/// is finished.
private struct Draft: Identifiable {
    let exercise: Exercise
    var weight: Double?
    var reps: [Int]
    var done = false
    var id: PersistentIdentifier { exercise.persistentModelID }

    init(_ exercise: Exercise) {
        self.exercise = exercise
        weight = exercise.weight
        reps = Array(repeating: Progression.target(for: exercise), count: max(exercise.targetSets, 1))
    }
}

struct TrainingView: View {
    let plan: WorkoutPlan

    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss

    @State private var drafts: [Draft] = []
    @State private var active: Int? = 0
    @State private var heavyDay = false
    @State private var confirmStop = false

    private var doneCount: Int { drafts.filter(\.done).count }

    var body: some View {
        Page {
            CreamHeader {
                BackButton(label: "Training stoppen") { stop() }
                Spacer()
                Text("\(doneCount) van \(drafts.count) gedaan")
                    .font(.app(14))
                    .foregroundStyle(Color.mutedOnCream)
            } content: {
                if !plan.note.isEmpty {
                    HeaderCaption(text: plan.note)
                }
                HeaderTitle(text: plan.name, size: 28)
                HStack(spacing: 6) {
                    ForEach(drafts) { draft in
                        Capsule()
                            .fill(draft.done ? Color.ink : Color.lineOnCream)
                            .frame(height: 4)
                    }
                }
                .padding(.top, 10)
                .accessibilityHidden(true)
            }
        } content: {
            VStack(spacing: 0) {
                ScrollViewReader { proxy in
                    ScrollView {
                        LazyVStack(spacing: 0) {
                            ForEach(drafts.indices, id: \.self) { index in
                                Group {
                                    if active == index {
                                        ActiveCard(draft: $drafts[index], save: { save(index, proxy: proxy) })
                                    } else {
                                        collapsedRow(index)
                                    }
                                }
                                .id(index)
                            }
                        }
                        .padding(.horizontal, 16)
                        .padding(.vertical, 12)
                    }
                    .scrollDismissesKeyboard(.interactively)
                }
                VStack(spacing: 8) {
                    Toggle(isOn: $heavyDay) {
                        VStack(alignment: .leading, spacing: 1) {
                            Text("Zware dag").font(.app(16))
                            Text("Deze training telt niet mee voor je voorstellen")
                                .font(.app(13, .footnote))
                                .foregroundStyle(Color.muted)
                        }
                    }
                    .toggleStyle(CreamToggleStyle())
                    Button("Training afronden", action: finish)
                        .buttonStyle(PrimaryButtonStyle())
                }
                .padding(.horizontal, 24)
                .padding(.top, 4)
                .padding(.bottom, 12)
                .overlay(alignment: .top) { Hairline() }
            }
        }
        .onAppear {
            if drafts.isEmpty {
                drafts = plan.sortedExercises.map(Draft.init)
            }
        }
        .confirmationDialog("Training stoppen zonder op te slaan?",
                            isPresented: $confirmStop,
                            titleVisibility: .visible) {
            Button("Stoppen zonder opslaan", role: .destructive) { dismiss() }
            Button("Training afronden en opslaan") { finish() }
            Button("Doorgaan", role: .cancel) {}
        } message: {
            Text("Je hebt \(doneCount) \(doneCount == 1 ? "oefening" : "oefeningen") gelogd.")
        }
    }

    private func collapsedRow(_ index: Int) -> some View {
        let draft = drafts[index]
        let goal = Progression.target(for: draft.exercise)
        let sub = draft.done
            ? "\(weightText(draft.weight)) · \(draft.reps.map(String.init).joined(separator: ", "))"
            : "\(draft.reps.count) × \(goal) reps · \(weightText(draft.weight))"
        return Button {
            withAnimation(.snappy) { active = index }
        } label: {
            HStack(spacing: 12) {
                ZStack {
                    if draft.done {
                        Circle().fill(Color.cream).frame(width: 26, height: 26)
                        Image(systemName: "checkmark")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundStyle(Color.ink)
                    } else {
                        Circle().stroke(Color(hex: 0x6B665E), lineWidth: 1).frame(width: 24, height: 24)
                    }
                }
                .frame(width: 26)
                VStack(alignment: .leading, spacing: 1) {
                    Text(draft.exercise.name)
                        .font(.app(16))
                        .foregroundStyle(draft.done ? Color.muted : Color.cream)
                    Text(sub)
                        .font(.app(13, .footnote))
                        .foregroundStyle(Color.muted)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, 8)
            .frame(minHeight: 60)
            .overlay(alignment: .bottom) { Hairline() }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(draft.exercise.name), \(draft.done ? "gedaan" : "nog te doen"). \(sub)")
        .accessibilityHint(draft.done ? "Aanpassen" : "Openen")
    }

    private func save(_ index: Int, proxy: ScrollViewProxy) {
        drafts[index].done = true
        let count = drafts.count
        let next = (1...count).map { (index + $0) % count }.first { !drafts[$0].done }
        withAnimation(.snappy) { active = next }
        if let next {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                withAnimation { proxy.scrollTo(next, anchor: .top) }
            }
        }
    }

    private func stop() {
        if doneCount == 0 {
            dismiss()
        } else {
            confirmStop = true
        }
    }

    private func finish() {
        let done = drafts.enumerated().filter { $0.element.done }
        guard !done.isEmpty else {
            dismiss()
            return
        }
        let now = Date()
        let session = WorkoutSession(date: now, planName: plan.name)
        session.isHeavyDay = heavyDay
        context.insert(session)
        for (index, draft) in done {
            let exercise = draft.exercise
            exercise.weight = draft.weight
            let log = ExerciseLog(exerciseName: exercise.name,
                                  order: index,
                                  weight: draft.weight,
                                  reps: draft.reps,
                                  techniqueGood: true,
                                  date: now)
            context.insert(log)
            log.session = session
            log.exercise = exercise
        }
        try? context.save()
        dismiss()
    }
}

/// The open exercise: suggestion, weight, reps and save.
private struct ActiveCard: View {
    @Binding var draft: Draft
    let save: () -> Void

    var body: some View {
        let exercise = draft.exercise
        let suggestion = Progression.suggestion(for: exercise)
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline) {
                Text(exercise.name)
                    .font(.app(18, .title3))
                    .accessibilityAddTraits(.isHeader)
                Spacer()
                Text("doel \(draft.reps.count) × \(Progression.target(for: exercise))")
                    .font(.app(13, .footnote))
                    .foregroundStyle(Color.muted)
            }
            if !exercise.notes.isEmpty {
                Text(exercise.notes)
                    .font(.app(13, .footnote))
                    .foregroundStyle(Color.muted)
                    .padding(.top, 2)
            }
            if let suggestion {
                HStack(spacing: 8) {
                    Text(Progression.reason(suggestion, exercise))
                        .font(.app(13, .footnote))
                        .foregroundStyle(Color.muted)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Button(Progression.actionTitle(suggestion)) {
                        Progression.apply(suggestion, to: exercise)
                        draft.weight = exercise.weight
                        draft.reps = Array(repeating: Progression.target(for: exercise), count: draft.reps.count)
                    }
                    .buttonStyle(OutlineButtonStyle())
                }
                .padding(.top, 8)
            }
            Hairline(color: Color.cardControl).padding(.top, 10)
            WeightStepper(weight: $draft.weight, step: exercise.increment, control: .cardControl)
                .padding(.vertical, 10)
            ForEach(draft.reps.indices, id: \.self) { set in
                Hairline(color: Color.cardControl)
                RepRow(label: "Set \(set + 1)", reps: $draft.reps[set], control: .cardControl)
            }
            Button("Opslaan en volgende", action: save)
                .buttonStyle(PrimaryButtonStyle(height: 48))
                .padding(.top, 10)
        }
        .padding(16)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 22))
        .padding(.vertical, 6)
    }
}

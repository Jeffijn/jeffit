import SwiftUI
import SwiftData
import Charts

struct ExerciseDetailView: View {
    @Bindable var exercise: Exercise
    @State private var chartMode = 0

    private var history: [ExerciseLog] { Progression.logs(for: exercise) }

    var body: some View {
        Form {
            Section("Nu") {
                HStack {
                    Text("Gewicht")
                    Spacer()
                    TextField("–", value: $exercise.weight, format: .number)
                        .keyboardType(.decimalPad)
                        .multilineTextAlignment(.trailing)
                        .frame(maxWidth: 90)
                    Text("kg").foregroundStyle(Color.secondary)
                }
                Picker("Status", selection: $exercise.status) {
                    ForEach(ProgressStatus.allCases) { status in
                        Text(status.label).tag(status)
                    }
                }
                Text(Progression.target(for: exercise))
                    .font(.subheadline)
                    .foregroundStyle(Color.secondary)
                if exercise.status == .readyToIncrease, let next = Progression.nextWeight(exercise) {
                    Button {
                        Progression.increase(exercise)
                    } label: {
                        Label("Verhoog naar \(weightText(next))", systemImage: "arrow.up.circle.fill")
                    }
                }
                if exercise.status == .tooHeavy, let previous = Progression.previousWeight(exercise) {
                    Button {
                        Progression.decrease(exercise)
                    } label: {
                        Label("Terug naar \(weightText(previous))", systemImage: "arrow.down.circle.fill")
                    }
                }
            }

            if history.count >= 2 {
                Section("Voortgang") {
                    Picker("Grafiek", selection: $chartMode) {
                        Text("Gewicht").tag(0)
                        Text("Volume").tag(1)
                    }
                    .pickerStyle(.segmented)
                    chart
                        .frame(height: 200)
                        .padding(.vertical, 8)
                }
            }

            Section("Geschiedenis") {
                if history.isEmpty {
                    Text("Nog niks gelogd.").foregroundStyle(Color.secondary)
                }
                ForEach(history) { log in
                    LogRow(log: log, showName: false)
                }
            }

            Section {
                TextField("Naam", text: $exercise.name)
                Stepper("Sets: \(exercise.targetSets)", value: $exercise.targetSets, in: 1...10)
                Stepper("Min. reps: \(exercise.repMin)", value: $exercise.repMin, in: 1...max(exercise.repMax, 1))
                Stepper("Max. reps: \(exercise.repMax)", value: $exercise.repMax, in: max(exercise.repMin, 1)...50)
                HStack {
                    Text("Stapgrootte")
                    Spacer()
                    TextField("2,5", value: $exercise.increment, format: .number)
                        .keyboardType(.decimalPad)
                        .multilineTextAlignment(.trailing)
                        .frame(maxWidth: 90)
                    Text("kg").foregroundStyle(Color.secondary)
                }
                TextField("Notities (stoelhoogte, grip, ...)", text: $exercise.notes, axis: .vertical)
            } header: {
                Text("Instellingen")
            } footer: {
                Text("Je gaat pas omhoog als je \(Progression.sessionsNeeded) trainingen achter elkaar alle sets op \(exercise.repMax) reps haalt met goede techniek. Daarna begin je weer onderin (\(exercise.repMin) reps) en bouw je op.")
            }
        }
        .navigationTitle(exercise.name)
        .navigationBarTitleDisplayMode(.inline)
        .scrollDismissesKeyboard(.interactively)
    }

    @ViewBuilder
    private var chart: some View {
        let points = Array(history.reversed())
        if chartMode == 0 {
            Chart(points) { log in
                LineMark(x: .value("Datum", log.date), y: .value("kg", log.weight ?? 0))
                PointMark(x: .value("Datum", log.date), y: .value("kg", log.weight ?? 0))
            }
            .chartYScale(domain: .automatic(includesZero: false))
        } else {
            Chart(points) { log in
                BarMark(x: .value("Datum", log.date, unit: .day), y: .value("Volume (kg)", log.volume))
            }
        }
    }
}

struct LogRow: View {
    let log: ExerciseLog
    let showName: Bool

    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(showName ? log.exerciseName : log.date.formatted(date: .abbreviated, time: .omitted))
                Text("\(weightText(log.weight)) × \(log.repsText)")
                    .font(.subheadline)
                    .monospacedDigit()
                    .foregroundStyle(Color.secondary)
            }
            Spacer()
            Image(systemName: log.techniqueGood ? "checkmark.circle" : "exclamationmark.triangle")
                .foregroundStyle(log.techniqueGood ? Color.green : Color.orange)
        }
    }
}

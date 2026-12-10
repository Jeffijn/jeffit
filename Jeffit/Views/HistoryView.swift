import SwiftUI
import SwiftData

/// All trainings, newest first, grouped by month.
struct HistoryView: View {
    @Environment(Router.self) private var router
    @Query(sort: \WorkoutSession.date, order: .reverse) private var sessions: [WorkoutSession]

    private var months: [(title: String, sessions: [WorkoutSession])] {
        let calendar = Calendar.current
        let thisYear = calendar.component(.year, from: .now)
        var result: [(String, [WorkoutSession])] = []
        for session in sessions {
            let month = DutchDate.month(session.date)
            let year = calendar.component(.year, from: session.date)
            let title = (year == thisYear ? month : "\(month) \(year)")
            let capitalized = title.prefix(1).uppercased() + title.dropFirst()
            if result.last?.0 == capitalized {
                result[result.count - 1].1.append(session)
            } else {
                result.append((capitalized, [session]))
            }
        }
        return result
    }

    var body: some View {
        Page {
            CreamHeader {
                BackButton()
                Spacer()
            } content: {
                HeaderTitle(text: "Geschiedenis")
                if let oldest = sessions.last {
                    Text("\(sessions.count) \(sessions.count == 1 ? "training" : "trainingen") sinds \(DutchDate.month(oldest.date))")
                        .font(.app(14))
                        .foregroundStyle(Color.mutedOnCream)
                }
            }
        } content: {
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 0) {
                    if sessions.isEmpty {
                        Text("Nog geen trainingen. Start er een vanaf het overzicht.")
                            .font(.app(14))
                            .foregroundStyle(Color.muted)
                            .padding(.vertical, 16)
                    }
                    ForEach(months, id: \.title) { month in
                        Text(month.title)
                            .font(.app(13, .footnote))
                            .foregroundStyle(Color.muted)
                            .padding(.top, 16)
                            .padding(.bottom, 4)
                            .accessibilityAddTraits(.isHeader)
                        ForEach(month.sessions) { session in
                            Button {
                                router.path.append(.session(session))
                            } label: {
                                row(session)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                .padding(.horizontal, 24)
                .padding(.bottom, 24)
            }
        }
    }

    private func row(_ session: WorkoutSession) -> some View {
        let count = session.sortedLogs.count
        let day = Calendar.current.component(.day, from: session.date)
        let weekday = DutchDate.weekdays[Calendar.current.component(.weekday, from: session.date) - 1]
        return HStack(spacing: 12) {
            Text("\(weekday) \(day)")
                .font(.app(15))
                .frame(width: 64, alignment: .leading)
            VStack(alignment: .leading, spacing: 1) {
                Text(session.planName).font(.app(15))
                Text("\(count) \(count == 1 ? "oefening" : "oefeningen")")
                    .font(.app(13, .footnote))
                    .foregroundStyle(Color.muted)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if session.isHeavyDay { HeavyDayTag() }
            Image(systemName: "chevron.right")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(Color.muted)
        }
        .frame(minHeight: 60)
        .overlay(alignment: .bottom) { Hairline() }
        .contentShape(Rectangle())
    }
}

/// One past training: adjust logs, mark as heavy day or delete.
struct SessionView: View {
    @Bindable var session: WorkoutSession
    @Environment(\.modelContext) private var context
    @Environment(Router.self) private var router
    @State private var editing: PersistentIdentifier?
    @State private var askDelete = false

    var body: some View {
        Page {
            CreamHeader {
                BackButton()
                Spacer()
            } content: {
                HeaderCaption(text: session.planName)
                HeaderTitle(text: DutchDate.long(session.date))
            }
        } content: {
            VStack(spacing: 0) {
                ScrollView {
                    LazyVStack(spacing: 0) {
                        ForEach(session.sortedLogs) { log in
                            if editing == log.persistentModelID {
                                LogEditor(log: log) { withAnimation(.snappy) { editing = nil } }
                            } else {
                                logRow(log)
                            }
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 12)
                }
                VStack(spacing: 4) {
                    Toggle(isOn: $session.isHeavyDay) {
                        VStack(alignment: .leading, spacing: 1) {
                            Text("Zware dag").font(.app(16))
                            Text("Telt niet mee voor je voorstellen")
                                .font(.app(13, .footnote))
                                .foregroundStyle(Color.muted)
                        }
                    }
                    .toggleStyle(CreamToggleStyle())
                    if askDelete {
                        deleteConfirmation
                    } else {
                        Button("Training verwijderen") { withAnimation { askDelete = true } }
                            .font(.app(15))
                            .foregroundStyle(Color.danger)
                            .frame(maxWidth: .infinity, minHeight: 44)
                    }
                }
                .padding(.horizontal, 24)
                .padding(.top, 4)
                .padding(.bottom, 12)
                .overlay(alignment: .top) { Hairline() }
            }
        }
    }

    private func logRow(_ log: ExerciseLog) -> some View {
        Button {
            withAnimation(.snappy) { editing = log.persistentModelID }
        } label: {
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 1) {
                    Text(log.exerciseName).font(.app(16))
                    Text("\(weightText(log.weight)) · \(log.repsText)")
                        .font(.app(13, .footnote))
                        .foregroundStyle(Color.muted)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Image(systemName: "pencil")
                    .foregroundStyle(Color.muted)
            }
            .padding(.horizontal, 8)
            .frame(minHeight: 60)
            .overlay(alignment: .bottom) { Hairline() }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityHint("Aanpassen")
    }

    private var deleteConfirmation: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Deze training verwijderen? Dit kun je niet ongedaan maken.")
                .font(.app(14))
            HStack(spacing: 8) {
                Button("Annuleren") { withAnimation { askDelete = false } }
                    .buttonStyle(OutlineButtonStyle())
                    .frame(maxWidth: .infinity)
                Button("Verwijderen", action: delete)
                    .font(.app(15))
                    .foregroundStyle(Color.ink)
                    .frame(maxWidth: .infinity, minHeight: 44)
                    .background(Color.danger, in: Capsule())
            }
        }
        .padding(14)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 18))
        .accessibilityElement(children: .contain)
    }

    private func delete() {
        let target = session
        router.remove { $0 == .session(target) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
            context.delete(target)
            try? context.save()
        }
    }
}

/// Inline editor for one logged exercise.
private struct LogEditor: View {
    @Bindable var log: ExerciseLog
    let close: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(log.exerciseName)
                .font(.app(18, .title3))
                .accessibilityAddTraits(.isHeader)
            Hairline(color: Color.cardControl).padding(.top, 10)
            WeightStepper(weight: $log.weight, step: log.exercise?.increment ?? 2.5, control: .cardControl)
                .padding(.vertical, 10)
            ForEach(log.reps.indices, id: \.self) { set in
                Hairline(color: Color.cardControl)
                RepRow(label: "Set \(set + 1)", reps: $log.reps[set], control: .cardControl)
            }
            Button("Klaar", action: close)
                .buttonStyle(PrimaryButtonStyle(height: 48))
                .padding(.top, 10)
        }
        .padding(16)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 22))
        .padding(.vertical, 6)
    }
}

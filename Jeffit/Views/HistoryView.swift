import SwiftUI
import SwiftData

struct HistoryView: View {
    @Environment(\.modelContext) private var context
    @Query(sort: \WorkoutSession.date, order: .reverse) private var sessions: [WorkoutSession]

    var body: some View {
        NavigationStack {
            List {
                ForEach(sessions) { session in
                    NavigationLink {
                        SessionDetailView(session: session)
                    } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(session.planName).font(.headline)
                            Text(session.date.formatted(date: .complete, time: .shortened))
                                .font(.subheadline)
                                .foregroundStyle(Color.secondary)
                        }
                    }
                }
                .onDelete { offsets in
                    let targets = offsets.map { sessions[$0] }
                    targets.forEach(delete)
                }
            }
            .navigationTitle("Geschiedenis")
            .overlay {
                if sessions.isEmpty {
                    ContentUnavailableView("Nog geen trainingen",
                                           systemImage: "clock",
                                           description: Text("Start een training bij Schema's."))
                }
            }
        }
    }

    private func delete(_ session: WorkoutSession) {
        let affected = session.logs.compactMap(\.exercise)
        context.delete(session)
        try? context.save()
        for exercise in affected {
            exercise.status = Progression.evaluate(exercise)
        }
    }
}

struct SessionDetailView: View {
    let session: WorkoutSession

    var body: some View {
        List {
            ForEach(session.sortedLogs) { log in
                LogRow(log: log, showName: true)
            }
        }
        .navigationTitle(session.planName)
        .navigationBarTitleDisplayMode(.inline)
    }
}

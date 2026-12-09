import SwiftUI
import SwiftData

@main
struct JeffitApp: App {
    var body: some Scene {
        WindowGroup {
            RootView()
        }
        .modelContainer(for: [WorkoutPlan.self, Exercise.self, WorkoutSession.self, ExerciseLog.self])
    }
}

struct RootView: View {
    @Environment(\.modelContext) private var context

    var body: some View {
        TabView {
            PlansView()
                .tabItem { Label("Schema's", systemImage: "dumbbell.fill") }
            HistoryView()
                .tabItem { Label("Geschiedenis", systemImage: "clock.arrow.circlepath") }
        }
        .onAppear { SeedData.seedIfNeeded(context) }
    }
}

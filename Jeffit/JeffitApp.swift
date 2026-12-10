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

/// Screens reachable from the overview.
enum Route: Hashable {
    case exercise(Exercise)
    case settings
    case exerciseSettings(Exercise)
    case history
    case session(WorkoutSession)
}

@Observable
final class Router {
    var path: [Route] = []

    /// Drops screens of something that is about to be deleted.
    func remove(where shouldRemove: (Route) -> Bool) {
        if let index = path.firstIndex(where: shouldRemove) {
            path.removeSubrange(index...)
        }
    }
}

struct RootView: View {
    @Environment(\.modelContext) private var context
    @State private var router = Router()

    var body: some View {
        NavigationStack(path: $router.path) {
            OverviewView()
                .navigationDestination(for: Route.self) { route in
                    Group {
                        switch route {
                        case .exercise(let exercise): ExerciseProgressView(exercise: exercise)
                        case .settings: SettingsView()
                        case .exerciseSettings(let exercise): ExerciseSettingsView(exercise: exercise)
                        case .history: HistoryView()
                        case .session(let session): SessionView(session: session)
                        }
                    }
                    .toolbar(.hidden, for: .navigationBar)
                }
                .toolbar(.hidden, for: .navigationBar)
        }
        .environment(router)
        .tint(Color.cream)
        .preferredColorScheme(.light)
        .onAppear { SeedData.seedIfNeeded(context) }
    }
}

/// Dark page under a cream header, used by every screen.
struct Page<Header: View, Content: View>: View {
    @ViewBuilder var header: Header
    @ViewBuilder var content: Content

    var body: some View {
        VStack(spacing: 0) {
            header
            content
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                .layoutPriority(1)
        }
        .foregroundStyle(Color.cream)
        .font(.app(16))
        .background(Color.ink.ignoresSafeArea())
    }
}

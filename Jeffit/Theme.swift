import SwiftUI
import UIKit

// MARK: - Colors

extension Color {
    init(hex: UInt32) {
        self.init(red: Double((hex >> 16) & 0xFF) / 255,
                  green: Double((hex >> 8) & 0xFF) / 255,
                  blue: Double(hex & 0xFF) / 255)
    }

    /// Warm off-white: header and primary buttons.
    static let cream = Color(hex: 0xEBE7E0)
    /// Near black: page background and text on cream.
    static let ink = Color(hex: 0x1D1D1D)
    /// Secondary text on ink.
    static let muted = Color(hex: 0x8F8A81)
    /// Secondary text on cream.
    static let mutedOnCream = Color(hex: 0x625D55)
    /// Fields, steppers and pills on ink.
    static let field = Color(hex: 0x2B2B2B)
    /// Selected pill on ink.
    static let fieldSelected = Color(hex: 0x4A4A4A)
    /// The open card in a list.
    static let card = Color(hex: 0x262626)
    /// Steppers inside a card.
    static let cardControl = Color(hex: 0x353535)
    /// Hairlines on ink.
    static let line = Color(hex: 0x2E2E2E)
    /// Hairlines on cream.
    static let lineOnCream = Color(hex: 0xD3CEC4)
    /// Outline of quiet elements on ink.
    static let outline = Color(hex: 0x3A3A3A)
    /// Destructive actions on ink.
    static let danger = Color(hex: 0xF0A597)
}

// MARK: - Type

extension Font {
    /// Avenir Next, scaled with Dynamic Type.
    static func app(_ size: CGFloat, _ style: Font.TextStyle = .body) -> Font {
        .custom("AvenirNext-Regular", size: size, relativeTo: style)
    }
}

// MARK: - Header

/// The cream block at the top of every screen: navigation on top, title at
/// the bottom, one fixed minimum height everywhere.
struct CreamHeader<Top: View, Content: View>: View {
    @ViewBuilder var top: Top
    @ViewBuilder var content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack { top }
                .frame(height: 44)
            Spacer(minLength: 8)
            content
        }
        .foregroundStyle(Color.ink)
        .padding(.horizontal, 24)
        .padding(.bottom, 20)
        .frame(maxWidth: .infinity, minHeight: 176, alignment: .leading)
        .background {
            UnevenRoundedRectangle(bottomLeadingRadius: 32, bottomTrailingRadius: 32)
                .fill(Color.cream)
                .ignoresSafeArea(edges: .top)
        }
    }
}

struct HeaderTitle: View {
    let text: String
    var size: CGFloat = 32

    var body: some View {
        Text(text)
            .font(.app(size, .largeTitle))
            .lineLimit(2)
            .minimumScaleFactor(0.7)
            .accessibilityAddTraits(.isHeader)
    }
}

struct HeaderCaption: View {
    let text: String

    var body: some View {
        Text(text)
            .font(.app(13, .footnote))
            .foregroundStyle(Color.mutedOnCream)
    }
}

/// Back chevron for screens with a hidden navigation bar.
struct BackButton: View {
    var label = "Terug"
    var action: (() -> Void)? = nil
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        Button {
            if let action { action() } else { dismiss() }
        } label: {
            Image(systemName: "chevron.left")
                .font(.system(size: 18, weight: .medium))
                .frame(width: 44, height: 44)
                .contentShape(Rectangle())
        }
        .padding(.leading, -12)
        .accessibilityLabel(label)
    }
}

// MARK: - Controls

/// Round − / + button, 44 pt.
struct RoundButton: View {
    let systemImage: String
    let label: String
    var background: Color = .field
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: systemImage)
                .font(.system(size: 16, weight: .medium))
                .foregroundStyle(Color.cream)
                .frame(width: 44, height: 44)
                .background(background, in: Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
    }
}

/// Cream capsule, the one main action of a screen.
struct PrimaryButtonStyle: ButtonStyle {
    var height: CGFloat = 52

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.app(16, .headline))
            .foregroundStyle(Color.ink)
            .frame(maxWidth: .infinity, minHeight: height)
            .background(Color.cream.opacity(configuration.isPressed ? 0.8 : 1), in: Capsule())
    }
}

/// Outlined capsule for a secondary action, such as accepting a suggestion.
struct OutlineButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.app(14, .subheadline))
            .foregroundStyle(Color.cream)
            .padding(.horizontal, 16)
            .frame(minHeight: 44)
            .overlay(Capsule().stroke(Color.cream, lineWidth: 1))
            .opacity(configuration.isPressed ? 0.7 : 1)
    }
}

/// Switch with a cream track when on.
struct CreamToggleStyle: ToggleStyle {
    func makeBody(configuration: Configuration) -> some View {
        Button {
            configuration.isOn.toggle()
        } label: {
            HStack(spacing: 12) {
                configuration.label
                    .frame(maxWidth: .infinity, alignment: .leading)
                Capsule()
                    .fill(configuration.isOn ? Color.cream : Color.outline)
                    .frame(width: 51, height: 31)
                    .overlay(alignment: configuration.isOn ? .trailing : .leading) {
                        Circle()
                            .fill(configuration.isOn ? Color.ink : Color.cream)
                            .padding(2)
                    }
                    .animation(.snappy(duration: 0.2), value: configuration.isOn)
            }
            .frame(minHeight: 56)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityRepresentation {
            Toggle(isOn: configuration.$isOn) { configuration.label }
        }
    }
}

/// Segmented pills to pick a schema.
struct PlanPicker: View {
    let plans: [WorkoutPlan]
    @Binding var selection: Int

    var body: some View {
        HStack(spacing: 4) {
            ForEach(Array(plans.enumerated()), id: \.element.persistentModelID) { index, plan in
                let selected = index == selection
                Button {
                    selection = index
                } label: {
                    Text(plan.name)
                        .font(.app(14, .subheadline))
                        .lineLimit(1)
                        .foregroundStyle(selected ? Color.cream : Color.muted)
                        .frame(maxWidth: .infinity, minHeight: 40)
                        .background(selected ? Color.fieldSelected : Color.clear, in: Capsule())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(selected ? .isSelected : [])
            }
        }
        .padding(4)
        .background(Color.field, in: Capsule())
    }
}

struct SectionLabel: View {
    let text: String

    var body: some View {
        Text(text)
            .font(.app(13, .footnote))
            .foregroundStyle(Color.muted)
    }
}

struct Hairline: View {
    var color: Color = .line

    var body: some View {
        color.frame(height: 1)
    }
}

struct HeavyDayTag: View {
    var body: some View {
        Text("zware dag")
            .font(.app(12, .caption))
            .foregroundStyle(Color.muted)
            .padding(.horizontal, 8)
            .padding(.vertical, 2)
            .overlay(Capsule().stroke(Color.outline, lineWidth: 1))
    }
}

/// One set row: label, −, value, +.
struct RepRow: View {
    let label: String
    @Binding var reps: Int
    var control: Color = .field

    var body: some View {
        HStack(spacing: 8) {
            Text(label)
                .font(.app(16))
                .frame(maxWidth: .infinity, alignment: .leading)
            RoundButton(systemImage: "minus", label: "\(label): 1 rep minder", background: control) {
                reps = max(0, reps - 1)
            }
            Text("\(reps)")
                .font(.app(18, .title3))
                .monospacedDigit()
                .frame(minWidth: 36)
                .accessibilityLabel("\(label): \(reps) reps")
            RoundButton(systemImage: "plus", label: "\(label): 1 rep meer", background: control) {
                reps = min(50, reps + 1)
            }
        }
        .frame(minHeight: 48)
    }
}

/// Weight with − and + in steps of the exercise's increment.
struct WeightStepper: View {
    @Binding var weight: Double?
    let step: Double
    var control: Color = .field

    var body: some View {
        HStack {
            RoundButton(systemImage: "minus", label: "Gewicht 1 stap lager", background: control) {
                if let w = weight { weight = max(0, w - step) }
            }
            Spacer()
            VStack(spacing: 0) {
                Text(weightText(weight))
                    .font(.app(28, .title))
                    .monospacedDigit()
                Text("per stap \(weightText(step))")
                    .font(.app(12, .caption))
                    .foregroundStyle(Color.muted)
            }
            .accessibilityElement(children: .combine)
            Spacer()
            RoundButton(systemImage: "plus", label: "Gewicht 1 stap hoger", background: control) {
                weight = (weight ?? 0) + step
            }
        }
    }
}

// MARK: - Dates

enum DutchDate {
    static let weekdays = ["zo", "ma", "di", "wo", "do", "vr", "za"]

    /// "ma 7 dec"
    static func short(_ date: Date) -> String {
        let day = Calendar.current.component(.weekday, from: date)
        return "\(weekdays[day - 1]) " + date.formatted(.dateTime.day().month(.abbreviated).locale(dutch))
            .replacingOccurrences(of: ".", with: "")
    }

    /// "Maandag 7 december"
    static func long(_ date: Date) -> String {
        let text = date.formatted(.dateTime.weekday(.wide).day().month(.wide).locale(dutch))
        return text.prefix(1).uppercased() + text.dropFirst()
    }

    /// "september"
    static func month(_ date: Date) -> String {
        date.formatted(.dateTime.month(.wide).locale(dutch))
    }
}

// MARK: - Swipe back with a hidden navigation bar

extension UINavigationController: @retroactive UIGestureRecognizerDelegate {
    override open func viewDidLoad() {
        super.viewDidLoad()
        interactivePopGestureRecognizer?.delegate = self
    }

    public func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
        viewControllers.count > 1
    }
}

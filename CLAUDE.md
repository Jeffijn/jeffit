# Jeffit

Jeffreys eigen fitness-app voor iPhone. Doel: gymschema's bijhouden (oefeningen, sets, reps, gewicht) en verantwoord progressive overload bereiken, zonder te snel te gaan en blessures te krijgen.

## Werkwijze
- Voertaal Nederlands, ook alle UI-copy (kalm, concreet, direct).
- Liever bullets dan lange alinea's. Geen em dashes.
- Stel vragen als iets onduidelijk is.

## Techniek
- Native iOS-app in SwiftUI + SwiftData, iOS 17+, alleen iPhone (`TARGETED_DEVICE_FAMILY = 1`).
- Bundle ID `app.jeffit.tracker`, gesigned met een gratis Apple ID (Personal Team).
- De app verloopt na 7 dagen; Jeffrey installeert hem dan opnieuw via Xcode. Data blijft bewaard zolang de app niet verwijderd wordt.
- Jeffreys setup: Xcode 27.2, iPhone 16 Pro Max op iOS 27.3 bèta.

## Bouwen (na elke wijziging)
Xcode 27.2 staat op `/Applications/Xcode-26.6.app` (hernoemd), terwijl `xcode-select` naar Xcode 26.2 wijst. Bouw daarom met `DEVELOPER_DIR`:

```bash
DEVELOPER_DIR=/Applications/Xcode-26.6.app/Contents/Developer xcodebuild -project Jeffit.xcodeproj -scheme Jeffit -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build
```

- Controleer op `** BUILD SUCCEEDED **` en loop `error:`/`warning:` regels na.
- Er is geen gedeeld scheme; xcodebuild maakt het `Jeffit`-scheme automatisch aan.

## Structuur
- `Jeffit.xcodeproj` gebruikt een file-system synchronized group: nieuwe bestanden in `Jeffit/` worden automatisch meegenomen. De pbxproj hoeft niet aangepast te worden.
- `Jeffit/JeffitApp.swift`: app-entry, `RootView` met tabs "Schema's" en "Geschiedenis", roept `SeedData` aan.
- `Jeffit/Models.swift`: SwiftData-modellen `WorkoutPlan`, `Exercise`, `WorkoutSession`, `ExerciseLog` en de enum `ProgressStatus`. Plus helpers `kgString` en `weightText`.
- `Jeffit/Progression.swift`: de progressie-logica (enum `Progression`).
- `Jeffit/SeedData.swift`: zet bij de eerste start schema A en B in de app (vlag `jeffit.didSeed.v1` in UserDefaults).
- `Jeffit/Views/`:
  - `PlansView`: overzicht van schema's en oefeningen.
  - `WorkoutView`: training loggen, slaat `WorkoutSession` + `ExerciseLog`s op en herberekent de status.
  - `ExerciseDetailView`: instellingen, grafiek, geschiedenis, knoppen voor verhogen/verlagen.
  - `PlanEditView`: schema bewerken, oefeningen toevoegen.
  - `HistoryView`: eerdere trainingen, met `SessionDetailView`.

## Data op de telefoon: voorzichtig met het schema
Jeffrey heeft echte trainingsdata in de app. SwiftData migreert lichte wijzigingen automatisch, maar:
- Nieuwe properties op een `@Model` krijgen altijd een defaultwaarde of zijn optioneel.
- Properties niet hernoemen of verwijderen zonder migratieplan (VersionedSchema / SchemaMigrationPlan). Overleg eerst.
- `statusRaw` slaat `ProgressStatus.rawValue` op; bestaande rawValues niet wijzigen.

## Progressie-logica (double progression)
- Standaard 3 sets van 8 tot 12 reps, met een instelbare stapgrootte per oefening (`increment`, in kg).
- `steady` (Opbouwen): blijf op hetzelfde gewicht en bouw op naar alle sets op 12.
- `readyToIncrease` (⬆️?): 2 trainingen achter elkaar (`sessionsNeeded`) alle sets op 12 reps, met techniek "goed". De app stelt +1 stap voor; Jeffrey bevestigt zelf.
- `justIncreased` (📈): net verhoogd, dus 8 tot 12 reps is prima. Daarna weer opbouwen naar 12.
- `tooHeavy` (⚠️): 2 trainingen achter elkaar onder de 8 reps of techniek matig. Suggestie: een stap terug.
- Een training met matige techniek telt nooit mee voor een verhoging.
- Alleen logs op het huidige gewicht tellen mee voor de evaluatie.

## Ideeën en wensen
- Apple Watch-app. Jeffrey gebruikt zijn Watch al als rusttimer.
- Kleine UX-verbeteringen.

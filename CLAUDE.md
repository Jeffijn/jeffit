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

## Ontwerp
- Ontwerpcanvas met alle schermen, besluiten en klikbaar prototype: https://claude.ai/artifact/Hzf9VLGdodTU8J3UGu6rXx
- Werkwijze: eerst in het canvas ontwerpen en laten goedkeuren, dan pas in de app bouwen.
- Stijl: antraciet (`ink` #1D1D1D) met een crème kop (`cream` #EBE7E0), Avenir Next, rustig en minimaal. Alle tokens en bouwstenen staan in `Jeffit/Theme.swift`.
- Elk scherm: crème kop met vaste minimale hoogte (navigatie boven, titel onder), donkere inhoud eronder. Systeemnavigatiebalk is verborgen; swipe-terug werkt via een extensie in `Theme.swift`.
- Testen: bouw voor de simulator en loop de flow door (`-destination 'generic/platform=iOS Simulator'`).

## Structuur
- `Jeffit.xcodeproj` gebruikt een file-system synchronized group: nieuwe bestanden in `Jeffit/` worden automatisch meegenomen. De pbxproj hoeft niet aangepast te worden.
- `Jeffit/JeffitApp.swift`: app-entry, `RootView` (NavigationStack met `Router` en `Route`), `Page` (kop + donkere inhoud).
- `Jeffit/Models.swift`: SwiftData-modellen `WorkoutPlan`, `Exercise`, `WorkoutSession`, `ExerciseLog`, plus helpers `kgString`, `weightText` en `dutch` (nl-locale).
- `Jeffit/Progression.swift`: repdoel, voorstellen en groeigrafiek (enum `Progression`).
- `Jeffit/Theme.swift`: kleuren, letter, kop, knoppen, steppers, schakelaar, datumteksten.
- `Jeffit/SeedData.swift`: zet bij de eerste start schema A en B in de app (vlag `jeffit.didSeed.v1` in UserDefaults).
- `Jeffit/Views/`:
  - `OverviewView`: groeigrafiek, weekoverzicht, schematabs, oefeningenlijst, Start.
  - `TrainingView`: training loggen, één oefening opengeklapt; slaat pas op bij "Training afronden".
  - `ExerciseProgressView`: grafiek, repdoel-ladder met voorstel, geschiedenis van één oefening.
  - `SettingsView`: schema's en oefeningen (`SettingsView`, `ExerciseSettingsView`).
  - `HistoryView`: alle trainingen per maand, en `SessionView` om een training aan te passen of te verwijderen.

## Data op de telefoon: voorzichtig met het schema
Jeffrey heeft echte trainingsdata in de app. SwiftData migreert lichte wijzigingen automatisch, maar:
- Nieuwe properties op een `@Model` krijgen altijd een defaultwaarde of zijn optioneel.
- Properties niet hernoemen of verwijderen zonder migratieplan (VersionedSchema / SchemaMigrationPlan). Overleg eerst.
- `statusRaw` slaat `ProgressStatus.rawValue` op; bestaande rawValues niet wijzigen.

## Progressie-logica (double progression met repdoel)
- Elke oefening heeft een repbereik (standaard 8 tot 12), sets (standaard 3) en een stapgrootte (`increment`, in kg).
- Repdoel (`targetReps`): één getal binnen het bereik. Leeg = afgeleid uit de laatste training op dit gewicht.
- Voorstellen (`Progression.suggestion`), nooit automatisch, Jeffrey bevestigt altijd zelf:
  - Alle sets op het repdoel gehaald (1 training): voorstel 1 rep meer.
  - 2 trainingen alle sets op het maximum: voorstel 1 stap zwaarder. Na de verhoging begint het repdoel weer op het minimum.
  - 2 trainingen onder het minimum: voorstel 1 stap terug.
- Doel niet gehaald: het doel blijft staan. Het repdoel kan zelf lager of hoger gezet worden via de ladder.
- Zware dag (`WorkoutSession.isHeavyDay`): telt niet mee voor voorstellen, staat wel in de geschiedenis.
- Alleen logs op het huidige gewicht tellen mee. Techniek wordt niet meer bijgehouden (`techniqueGood` blijft in het model voor oude data).
- `statusRaw`/`ProgressStatus` worden niet meer gebruikt in de UI, maar blijven in het model staan voor bestaande data.

## Ideeën en open punten
- Apple Watch-app. Jeffrey gebruikt zijn Watch al als rusttimer.
- Uit de UX-review nog open: rusttimer na een set, tonen welk schema aan de beurt is, lege toestanden, ongedaan maken, toegankelijkheid van grote tekst, volgorde van oefeningen aanpassen.

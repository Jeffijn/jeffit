# Jeffit

Jeffreys eigen fitness-app. Doel: gymschema's bijhouden (oefeningen, sets, reps, gewicht) en verantwoord progressive overload bereiken, zonder te snel te gaan en blessures te krijgen.

**De web-app (PWA) in `web/` is leidend.** De native iOS-app in `Jeffit/` blijft staan als referentie, maar wordt niet meer ontwikkeld.

## Werkwijze
- Voertaal Nederlands, ook alle UI-copy (kalm, concreet, direct).
- Liever bullets dan lange alinea's. Geen em dashes.
- Stel vragen als iets onduidelijk is.
- Jeffrey is designer, geen developer: leg git- en techbegrippen kort in gewone taal uit.
- Eerst ontwerpen in het canvas en laten goedkeuren, dan bouwen. Kleine wijzigingen mogen direct.

## Web-app: techniek
- Gewoon HTML, CSS en vanilla JavaScript (ES modules). **Geen build-stap, geen node_modules, geen frameworks.**
- Gehost op GitHub Pages: https://jeffijn.github.io/jeffit/ (repo: https://github.com/Jeffijn/jeffit). Een push naar `main` staat binnen ongeveer een minuut live.
- Jeffrey zet de app in Safari op zijn iPhone op het beginscherm.
- Data staat alleen lokaal in `localStorage` (sleutel `jeffit.v1`), met `navigator.storage.persist()`. Export en import als JSON in Instellingen > Backup.

## Web-app: structuur (`web/`)
- `index.html`: de schil. Laadt `style.css` en `app.js`.
- `app.js`: alle schermen, routing via de hash, acties via `data-action` en event delegation.
  - `#/` Overzicht: groeigrafiek, weekoverzicht (schemaletter met vinkje erachter), schematabs, oefeningenlijst, Start. Loopt er een training, dan zweeft onderaan het scherm "Schema A bezig" met "Ga verder" (`.float-bar`, sticky zodat trekken om te verversen blijft werken). Bij openen staat het schema open dat aan de beurt is (het schema na dat van je laatste training). Het weekoverzicht veeg je terug tot je eerste training; dubbeltik brengt je naar deze week (`setupWeeks()`, `ui.weeksBack`).
  - `#/training` Training: bovenaan de lijst de warming-up (`plan.note`, zonder het woord Warming-up: dat zet het scherm er zelf voor; niet af te vinken), rechtsboven een prullenbak met een klein menu om de lopende training weg te gooien (`discardMenu()`, tik ernaast sluit). Alle oefeningen ingeklapt, met de volgende stap al ingevuld (↑ of ↓ bij reps of gewicht als het anders is dan vorige keer). Afvinken via het rondje, openklappen om gewicht (− / + of intypen) of reps aan te passen; "Opslaan" verschijnt pas na een wijziging. Onderin een rond knopje met een gezichtje ("Hoe ging het?") naast Training afronden. Tikken rouleert: Normaal, Erg lekker, Mindere dag, met een korte animatie achter de balk (`feelingButton()`, `playFeeling()`; niet bij verminderde beweging). Hetzelfde knopje staat op Training bekijken. Afvinken geeft een korte animatie (`playCheck()`). Na Training afronden volgt schermvullend een moment (`playFinish()`): "Goed gedaan" bij Normaal, uitbundiger bij Erg lekker, niets bij Mindere dag. De training is dan al opgeslagen. Het concept staat in `state.draft` en overleeft herladen.
  - `#/oefening/<id>` Progressie van één oefening: grafiek, repdoel-ladder, voorstel, geschiedenis.
  - `#/instellingen` Schema's, oefeningen, volgorde, backup. `#/instellingen/oefening/<id>` Oefening instellen.
  - `#/geschiedenis` Alle trainingen per maand. `#/training/<sessionId>` Training bekijken, aanpassen, dag-gevoel wijzigen, verwijderen.
- `progression.js`: de progressie-logica, zonder DOM. Getest in `tests/progression.test.js`.
- `store.js`: opslag, seed (Schema A en B), normaliseren, export en import.
- `style.css`: alle stijl, met tokens als CSS-variabelen bovenaan.
- `sw.js`: service worker. Network-first (met `cache: 'no-cache'`), cache als terugval voor offline. `skipWaiting` + `clients.claim`.
- `version.json`: versie van de deploy. De app haalt die op (met `?t=` tegen caches) bij terugkeren naar de app, bij focus en elke minuut, en herlaadt als er een nieuwe versie is (niet als je aan het typen bent).
- Pull-to-refresh (in `app.js`): bovenaan trekken herlaadt de app. Een zijwaartse veeg telt niet als trekken. `overscroll-behavior-y: none` zet het iOS-veren uit, zodat dit gebaar werkt.
- `manifest.webmanifest`, `icons/` (180, 192, 512 px, gemaakt met `python3 tools/app-icon.py`).
- `package.json`: alleen `"type": "module"` en het testscript, geen dependencies.

## Datamodel (`localStorage`, `jeffit.v1`)
- `plans[]`: `{ id, name, note, order, exercises[] }`
- `exercises[]`: `{ id, name, order, weight (kg of null), increment, targetSets, repMin, repMax, targetReps (null = afleiden), notes, lastIncreaseDate }`
- `sessions[]`: `{ id, date (ISO), planId, planName, feeling ('minder' | 'normaal' | 'lekker'), logs[] }`. met `logs[]`: `{ exerciseId, exerciseName, order, weight, reps[] }`. Oude data met `heavy: true` wordt bij het laden omgezet naar `feeling: 'minder'`.
- `draft`: de training die bezig is, of `null`. `selectedPlan`, `lastBackup`.
- Nieuwe velden altijd een standaardwaarde geven in `normalize()` in `store.js`, zodat oude backups blijven werken. Jeffrey heeft echte data op zijn telefoon.

## Progressie-logica (double progression met repdoel)
- Elke oefening heeft een repbereik (standaard 8 tot 12), sets (standaard 3) en een stapgrootte in kg.
- Repdoel: één getal binnen het bereik. Leeg = afgeleid uit de laatste training op het huidige gewicht.
- Voorstellen (`suggestion()`). Een nieuwe training vult de volgende stap vooraf in, met ↑/↓; pas bij opslaan wordt het doel of gewicht aangepast. Zet je het terug of haal je het doel niet, dan blijft het oude doel staan. Typ je een eigen gewicht, dan volgt het repdoel uit wat je daarmee deed (`finish()`). Op de progressiepagina kun je een voorstel ook los bevestigen:
  - Alle sets op of boven het repdoel (1 training): nieuw doel = 1 rep boven wat je minimaal haalde, maximaal de bovenkant van het bereik (12, 12, 12 met doel 9 wordt doel 12).
  - 2 trainingen alle sets op het maximum: voorstel 1 stap zwaarder. Daarna begint het repdoel weer op het minimum.
  - 2 trainingen onder het minimum: voorstel 1 stap terug.
- Doel niet gehaald: het doel blijft staan. Het repdoel is zelf te verzetten via de ladder.
- Hoe ging het: "Mindere dag" telt niet mee voor voorstellen. "Normaal" (standaard) en "Erg lekker" tellen gewoon mee; "erg lekker" is alleen een label in de geschiedenis.
- **Zelfde naam = zelfde oefening**, ook in verschillende schema's (hoofdletters en spaties tellen niet, "Nieuwe oefening" wordt niet gekoppeld). Trainingen tellen samen, en gewicht, repdoel, stapgrootte, sets en repbereik lopen gelijk. Notities en volgorde zijn per schema.
  - In `app.js` altijd `sessionsFor(ex)` aan `P.*` meegeven in plaats van `state.sessions`, en na elke wijziging van een gedeeld veld `syncLinked(ex)` aanroepen.
  - `P.reconcile()` trekt verschillen gelijk bij het laden, importeren en hernoemen: de oefening die het laatst getraind is wint.
- Alleen trainingen op het huidige gewicht tellen mee. Techniek wordt niet bijgehouden.
- Grafiek op het Overzicht: gemiddelde groei van het werkgewicht in procent over alle oefeningen.

## Lokaal draaien en testen
```bash
cd web && python3 -m http.server 8765
```
- Open http://localhost:8765. In Claude Code: `.claude/launch.json` sluit de Browser aan op poort 8765 (start de server eerst zelf; macOS laat de app-server niet in Documenten lezen).
- Tests: `cd web && node --test` (ingebouwde testrunner van Node, geen installatie nodig).
- Test op telefoonformaat (375 × 812).

## Deploy
- `.github/workflows/pages.yml`: bij elke push naar `main` (wijzigingen in `web/`) draaien de tests, wordt `__BUILD__` in `app.js`, `sw.js` en `version.json` vervangen door datum, tijd en commit, en gaat `web/` (zonder `tests/` en `package.json`) naar GitHub Pages.
- Het versienummer staat onderaan Instellingen. Lokaal staat er "lokale versie".
- GitHub Pages moet in de repo op Settings > Pages > Source: **GitHub Actions** staan.

## Ontwerp
- Ontwerpcanvas met alle schermen, besluiten en klikbaar prototype: https://claude.ai/artifact/Hzf9VLGdodTU8J3UGu6rXx
- Reps staan overal als "12, 12, 12" (één getal per set), gepland en gedaan.
- Stijl: antraciet (#1D1D1D) met een crème kop (#EBE7E0), Avenir Next, rustig en minimaal. Geen licht/donker-wissel, geen accentkleur.
- Drie koppen (`header({ size })` en `compactHeader()` in `app.js`): groot op het Overzicht, middel op schermen met data in de kop (Oefening-progressie, Training), compact op Instellingen, Oefening instellen, Geschiedenis en Training bekijken (terugknop en titel op één regel). Ronde hoeken alleen bij groot en middel. Tapdoelen minimaal 44 px.
- iOS-statusbalk: iOS 26+ negeert `theme-color` en neemt de kleur van het eerste beeld over. Daarom zijn `html` en `body` crème (ook inline in `index.html`) en is alleen `.page` antraciet.
- App-icon: JEFFIT in Avenir Next Condensed Bold, crème op antraciet, met een subtiele spotlight van boven en een zachte schaduw onder het woordmerk. De native app heeft nog het vlakke icon.

## Native iOS-app (referentie, niet meer in ontwikkeling)
- SwiftUI + SwiftData in `Jeffit/`, zelfde schermen en logica als de web-app.
- Bouwen: `DEVELOPER_DIR=/Applications/Xcode-26.6.app/Contents/Developer xcodebuild -project Jeffit.xcodeproj -scheme Jeffit -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build` (Xcode 27.2 staat hernoemd als Xcode-26.6.app).
- Gratis Apple ID: de app verloopt na 7 dagen. Data in de native app staat los van de web-app.

## Open punten
- Uit de UX-review: rusttimer na een set, lege toestanden, ongedaan maken.

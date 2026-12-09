# Jeffit

Simpele fitness-logger voor iPhone (SwiftUI + SwiftData, iOS 17+).

## Op je iPhone zetten (gratis Apple ID)

1. Open `Jeffit.xcodeproj` in Xcode.
2. Klik links op het project **Jeffit** > target **Jeffit** > tab **Signing & Capabilities**.
3. Kies bij **Team** je eigen Apple ID ("Personal Team"). Nog niet toegevoegd? Xcode > Settings > Accounts > +.
4. Krijg je een fout over de Bundle Identifier: maak hem uniek, bijvoorbeeld `app.jeffit.tracker.<jouwnaam>`.
5. Sluit je iPhone aan via de kabel (of zelfde wifi na de eerste keer) en kies hem bovenin als doel.
6. Zet op je iPhone **Ontwikkelaarsmodus** aan: Instellingen > Privacy en beveiliging > Ontwikkelaarsmodus (herstart nodig).
7. Druk op ▶︎ (Cmd+R).
8. Eerste keer: Instellingen > Algemeen > VPN en apparaatbeheer > vertrouw je eigen ontwikkelaarsprofiel.

Met een gratis account verloopt de app na **7 dagen**. Dan gewoon opnieuw op ▶︎ drukken met je iPhone aangesloten. Je data blijft bewaard, zolang je de app niet verwijdert.

## Hoe de progressie werkt (double progression)

- Elke oefening heeft een rep-range (standaard 3 sets van 8 tot 12) en een stapgrootte.
- **Opbouwen**: blijf op hetzelfde gewicht tot je alle sets op 12 reps haalt.
- **⬆️? Misschien hoger**: 2 trainingen achter elkaar alle sets op 12, met goede techniek. Pas dan stelt de app voor om een stap omhoog te gaan.
- **📈 Net verhoogd**: na een verhoging is 8 tot 12 reps prima. Je bouwt weer op naar 12.
- **⚠️ Te zwaar?**: 2 trainingen achter elkaar onder de 8 reps of matige techniek. De app stelt voor een stap terug te gaan.
- Techniek "niet goed" telt nooit mee voor een verhoging. Zo ga je niet te snel.

Alles is per oefening aan te passen (sets, reps, stapgrootte, status).

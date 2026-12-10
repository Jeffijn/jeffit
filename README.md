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

## Hoe de progressie werkt (double progression met repdoel)

- Elke oefening heeft een repbereik (standaard 3 sets van 8 tot 12), een stapgrootte en een repdoel binnen dat bereik.
- **Rep omhoog**: haal je alle sets op je repdoel, dan stelt de app de volgende keer 1 rep meer voor (↑ bij de reps).
- **Gewicht omhoog**: 2 trainingen achter elkaar alle sets bovenin het bereik? Dan stelt de app 1 stap zwaarder voor (↑ bij het gewicht). Daarna begint je repdoel weer onderin.
- **Gewicht omlaag**: 2 trainingen onder het minimum? Dan stelt de app 1 stap terug voor (↓).
- Niets gaat vanzelf: je bevestigt elk voorstel zelf. Doel niet gehaald, dan blijft het staan.
- **Zware dag**: zet je die aan bij het afronden, dan telt die training niet mee voor voorstellen.

Sets, repbereik, stapgrootte en notities pas je per oefening aan via het tandwiel.

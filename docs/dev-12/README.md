# Fitness Manager 0.20.0-dev.12

[Desktop](coach-desktop.png) · [iPhone-formaat](coach-iphone.png) · [Gesprekslijst](gesprekken-iphone.png) · [Workoutdetails](workout-iphone.png)

De beelden komen uit de werkende lokale build op `feature/coach-design-020`. Chromium toont fictieve gesprekken en trainingsgegevens. De testverbinding simuleert ChatGPT. Voor de mobiele beelden is een scherm van 390 × 844 CSS-pixels met dubbele pixeldichtheid gebruikt.

## Gesprek op de telefoon

De berichtinvoer blijft onderaan staan. Via de geschiedenis zijn gesprekken en het archief bereikbaar. **Gebruik advies** neemt één gekozen antwoord mee naar een nieuw concept. Tik op een workoutkaart om de oefeningen te bekijken. Opslaan en plannen vragen elk om een eigen bevestiging.

<img src="coach-iphone.png" alt="Gesprek over een wedstrijd met een compact krachtvoorstel en vaste invoer" width="370">
<img src="workout-iphone.png" alt="Geopende workout met vier oefeningen, herhalingen, rusttijden en twee acties" width="370">

## Gesprek op de laptop

Het gesprek staat tussen de doorzoekbare lijst en de trainingscontext. Op de laptop verstuurt Enter het bericht en voegt Shift+Enter een regel toe. Bij aanraakbediening voegt Enter een regel toe. Ctrl+Enter of Command+Enter verstuurt ook met een extern toetsenbord.

![Chat, gesprekskeuze en persoonlijke context op 1440 × 900](coach-desktop.png)

## Gegevens delen

Onder **Instellingen → Coach** staan het sportprofiel, de verbindingsopties, de beschikbare modellen en de lokale toestemming voor delen met ChatGPT. In de privéapp kun je onder **Profiel en gesprekken** twee afzonderlijke koppelingen met bart-ai inschakelen. Beide beginnen uit. Het inschakelen van een koppeling verleent geen toestemming voor AI-gegevensdeling. De geïnstalleerde versie op bart-ai is nog dev.11.3.

De [lokale startstappen](../../README.md#start-lokaal) gebruiken de handmatige ChatGPT-route. De geautomatiseerde browsertest in `scripts/test-browser.mjs` oefent daarnaast de chat met een testverbinding en de beveiligde privéapp met een lokale HTTPS-testserver.

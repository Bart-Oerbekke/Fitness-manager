# Fitness Manager 0.20.0 — integrale zelfreview

**Beoordeelde versie 0.20.0-dev.11.1** op `feature/release-audit-020`, voortbouwend op dev.11 `21890ca`. De audit vergelijkt met de goedgekeurde dev.7.1 `a0389e2` en de eerste desktopimplementatie `325f96b`. De ontwikkeltests gebruikten synthetische gegevens. Na deze audit is op 13 december 2026 alleen de installatie van dev.11.1 op de persoonlijke VM goedgekeurd en uitgevoerd. Zie [installatieverslag](CHANGE.md#installatie-van-0200-dev111-op-bart-ai). De persoonlijke gegevens zijn bij deze installatie niet gemigreerd. Expo bleef ongewijzigd.

## Werking en bewijs

| Prioriteit | Beoordeling |
| --- | --- |
| Gegevensintegriteit | De lokale toestand met gezamenlijke basis en uitgaand verzoek staat in één IndexedDB-transactie. Een verouderd venster krijgt een revisiefout. Koppelen en herstellen bewaren een lokale kopie. Herstel koppelt sync los. Testdekking voor heropenen, ongeldige invoer, dubbele registratie, gewijzigde database-identiteit, beschadigde opslag en conflicterende bewerkingen. |
| Synchronisatie | Twee geïsoleerde Chromium-profielen op een tijdelijke HTTPS-kopie met echte IndexedDB en SQLite. Planning met programma op de laptop gekoppeld, training versleept, extra activiteit aangemaakt, op de telefoon ontvangen. Na offline afronding kwam de gelogde set op de laptop binnen na het verlaten van een open concept. Beide kanten bereikten revisie 4. Tegengestelde energiescores 2 en 4 vroegen een keuze. Beide waarden bleven zichtbaar tot bevestiging. |
| Offline | De worker slaat alleen appbestanden op. Eerste installatie vereist verbinding. Offline hervatten na herladen, voltooien en opnieuw openen zijn beproefd. Achtergrondsynchronisatie bij gesloten iOS-app is niet gegarandeerd. Bij heropening of terugkeer naar de voorgrond volgt een nieuwe poging. |
| Bediening | Browsercontrole op 320, 375, 390 en 430 CSS-pixels en brede desktop. Visuele zelfreview van Vandaag, de planning, programmaweken, setvelden, progressie en conflictkeuze. Echte browserinteractie met drag-and-drop, verplaatsen via het datumformulier en Enter, terug, swipe, focus, programmakeuze, trainingssets en coachbevestiging. De kalender heeft ook een datumformulier. Geen fysieke iOS-, VoiceOver- of complete WCAG-keuring. |
| Prestaties | De build bevat 102 bestanden en circa 18,75 MB, waarvan circa 18,21 MB illustraties. De updateproef verving één illustratie. De browser haalde daarbij één afbeelding van 73.551 bytes opnieuw op. Browsercontroles op behoud van focus, scrolpositie en ongewijzigde kaarten. De sync gebruikt volledige momentopnamen tot 10 MiB, met een klein antwoord bij ongewijzigde revisie. Er is geen langlopende belastingtest op bart-ai uitgevoerd. |
| Beveiliging | De service luistert lokaal. Alleen de persoonlijke Tailscale-identiteit via Serve mag de API gebruiken. Controle op herkomst, eigen requestheader, limieten, inhoud, bestandsrechten en eigenaar. Geen API-cache. De SQLite-database bevat leesbare trainingsgegevens en notities. Beveiliging berust mede op de vertrouwde lokale proxy en eenpersoonstoegang tot de VM. De controlewaarde detecteert beschadiging en biedt geen bescherming tegen een kwaadwillende beheerder. |
| Onderhoud | Geen nieuwe productiedienst of runtimepakket. Opslagschema v1 behouden, aparte modules voor gegevensselectie, transport, SQLite en analyse. De grote bestaande appmodule blijft een aandachtspunt. De GitHub-workflow voert syntaxcontrole, Node-tests, build en Chromium uit. Vercel-uitrol staat uit voor de betrokken featurebranches. |

## Opgeloste bevindingen

| Prioriteit | Locatie en effect | Herstel en bewijs |
| --- | --- | --- |
| Blokkerend | Een onbevestigd verzoek kon bij snel ongedaan maken uit de wachtrij verdwijnen terwijl het nog onderweg was. | `sync-client.mjs` handelt de onveranderde envelop eerst af. Regressietest met drie revisies en een late herhaling. |
| Blokkerend | Gelijktig herplande programma’s konden verschillende gegenereerde afspraken combineren. | `sync-data.mjs` eist bij conflicterende programma’s met verschillende agenda’s één volledige versie. Ook dubbele afronding en ongeldige verwijzingen blokkeren een automatische combinatie. |
| Blokkerend | Onvolledige verzamelingen konden bij het lezen van een serverkopie als lege lijsten worden geïnterpreteerd. | Strikte controle van alle gedeelde lijsten en unieke koppeling van afrondingen. De lokale import blijft oudere exports ondersteunen. Tests met een ontbrekende lijst en dubbele registratie. |
| Overig | Herstelscores waren als technische velden getoond. Eén keuze gold voor alle verschillen. | Verschillen per registratie met herkenbare velden en verplichte keuzes, controles op geldigheid na combineren. Bij complexe verschillen zijn volledige gegevens uitklapbaar. |
| Overig | Een breed selectievakje drukte het label Drop uit elkaar. | Vaste breedte, flexibele rij, controle op scherm en in de browsertest. |
| Overig | Een overgeslagen oefening met eerder ingevulde sets kon meetellen voor een record. | Dezelfde uitsluiting voor oefenstatistieken en spiergroepen. |

## Migratie en herstel na afzonderlijk akkoord

1. Controleer de exacte build, GitHub-checks, huidige versie, Node 24, schijfruimte, Tailscale-identiteit en privémap. Bewaar de huidige appbestanden. Houd dezelfde HTTPS-origin en hetzelfde PWA-pad aan zodat de bestaande IndexedDB bereikbaar blijft. De coachconfiguratie blijft buiten Git en de trainingsdatabase.
2. Rond een actieve sessie eerst af. Bewaar een afzonderlijke privé-export van het apparaat met de actuele historie en controleer de importeerbaarheid. Een back-up in dezelfde browser beschermt niet tegen verlies van de telefoon. Een lokale export kan coachgesprekken en profiel bevatten.
3. Bij een al bestaande serverdatabase eerst een consistente onafhankelijke kopie maken met SQLite-back-up of bij gestopte service. Verifieer die kopie in een afgeschermde tijdelijke map. Bewaar bij een lege server het bronapparaat als eerste gegevensbron. Koppelen is een expliciete actie in Instellingen.
4. Vergelijk bij de eerste koppeling aantallen, laatste trainingsdatum en eventuele verschillen. De app bewaart vóór het toepassen een gecontroleerde kopie. Controleer na synchronisatie de serverrevisie, de lokale toestand en een bekende geregistreerde set. Koppel daarna het tweede apparaat en vergelijk ook daar.
5. Stop bij een afwijking de synchronisatie, bewaar de betrokken exports en controleer de kopie van vóór de koppeling, de vorige lokale toestand en de vorige serverrevisie. Een import vraagt bevestiging en zet sync uit. Een vorige serverrevisie bevat alleen trainingsgegevens. Na herstel opnieuw vergelijken vóór koppeling. Zet de app indien nodig terug naar de bewaarde goedgekeurde versie met behoud van dezelfde origin. Verwijder geen lokale opslag. Behandel een teruggezette database met lagere revisie altijd afzonderlijk.

## Grenzen van de beoordeling

De proxyproef simuleert Tailscale-identiteit op loopback. Bij de latere installatie zijn de VM, vrije ruimte, status van de ChatGPT-sessie en de modellijst gecontroleerd. De iPhone-opslag en het herstel van persoonlijke gegevens vallen buiten deze controle. De coachproef gebruikt gecontroleerde antwoorden. De meerweekse planner maakt één vast moment per week voor twee tot zes weken. De kwaliteit van vrije modelantwoorden en de actualiteit van externe literatuur vereisen afzonderlijke verificatie. Verzoeken om externe documentatie gaven HTTP 403. De opmerkingen over HealthKit, WHOOP en Strava zijn een verkenning.

De definitieve release blijft open. De installatie is afgerond. De eerste gegevensoverdracht vraagt bevestiging in de app. Een eventuele merge of stabiele publicatie vraagt afzonderlijk akkoord. De codecontrole en visuele beoordeling zijn een zelfreview. Zie [CHANGE.md](CHANGE.md) voor de uitgevoerde controles en [README.md](README.md) voor de lokale preview.

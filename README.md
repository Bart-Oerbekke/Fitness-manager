# Fitness Manager

Persoonlijke trainingsapp voor laptop en iPhone met fitness, voetbal en andere sportactiviteiten in één kalender. De ontwikkelversie staat op featurebranches. Zie [PRODUCT.md](PRODUCT.md#roadmap-0200) voor de roadmap en [CHANGE.md](CHANGE.md) voor de teststatus.

De ontwikkelbranch `feature/coach-design-020` bevat **0.20.0-dev.12**. [Bekijk de coach op laptop en iPhone](docs/dev-12/README.md). Gesprekken en het sportprofiel kunnen in deze versie ieder apart gekoppeld worden. Beide keuzes staan standaard uit.

De privéapp op bart-ai draait sinds 13 december 2026 op **0.20.0-dev.11.3**, commit [6352603](https://github.com/Bart-Oerbekke/Fitness-manager/commit/63526035140a26c929d15ab6b2e002e461723666) van `feature/today-progress-020`. [Bekijk de dagkaart](docs/dev-11-3/README.md) en [het overzicht van Progressie](docs/dev-11-2/README.md#progressie).

Als een apparaat nog de vorige versie toont, rond dan een lopende training af en kies **Training → Instellingen → Applicatie → Controleren op updates → Bijwerken**. De stabiele release 0.20.0 blijft open. Zie [audit en herstel](AUDIT-020.md) en de [installatiecontrole](CHANGE.md#installatie-van-0200-dev113-op-bart-ai).

## Eenmalig koppelen via de privéapp

Open eerst de bestaande iPhone-app met de actuele historie en een actieve Tailscale-verbinding. Rond een eventuele training af. Kies bij **Training → Instellingen** eerst **Back-up exporteren** en bewaar die kopie privé. Gebruik zo nodig **Controleren op updates → Bijwerken**. Sluit andere appvensters en heropen de app als de oude versie zichtbaar blijft. Wis geen websitegegevens.

Kies **Synchronisatie → Apparaat koppelen**. Vergelijk de aantallen en de laatste trainingsdatum. Bevestig alleen als de gegevens kloppen. Wacht tot **Gesynchroniseerd** verschijnt. Koppel daarna de laptop via dezelfde privéapp en controleer ook daar de vergelijking. De trainingskoppeling laat lopende sessies, gesprekken, sportprofiel, toestemming en inloggegevens op dit apparaat. Vanaf dev.12 staan de twee aanvullende keuzes onder **Instellingen → Profiel en gesprekken** in de privéapp. Ontkoppelen stopt het uitwisselen en laat bestaande kopieën staan.

## Start lokaal
Node 22.13 of nieuwer en Python 3. Open een checkout van deze branch en voer uit:
```sh
npm run check
npm test
npm start
```
Open http://localhost:8000. Gebruik uitsluitend fictieve gegevens. Geen npm-installatie nodig. Privésynchronisatie vereist de Tailscale-omgeving. De gewone lokale server werkt met IndexedDB. Geen publieke preview/deployment ingesteld.

## Projectafspraken
AGENTS.md, REVIEWFLOW.md en GITHUB-INRICHTING.md blijven leidend. PRODUCT.md en DESIGN.md bevatten de goedgekeurde productrichting en schermen. TECH.md beschrijft architectuur, controles en releasegrenzen. CHANGE.md bevat de actuele wijziging en bewijs.

## Ontwikkelflow
Eigen featurebranch, gerichte commits, PR, echte checks, zelfreview en preview. Merge en publicatie uitsluitend na afzonderlijk akkoord. Geen externe kosten zonder akkoord. Geen echte trainingsdata of sleutels in GitHub.

## Testhosting
`npm run build` maakt een afzonderlijke dist-map met uitsluitend appbestanden. Externe previews en publicatie vereisen goedkeuring. Automatische Vercel-uitrol is uitgeschakeld op de betrokken featurebranches. De bestaande privéapp blijft op dezelfde HTTPS-origin.

## Lokale opslagreview
IndexedDB blijft de lokale opslag. Synchronisatie wordt na een eventuele installatie per apparaat gekoppeld. Start via npm start en gebruik fictieve gegevens. Test migratie met een bestaande localStorage-snapshot, maak een export, open de app offline na een eerste online bezoek en verifieer dat afgeronde opslagtransacties na herladen blijven bestaan. Herstelimport controleert de inhoud en bewaart de vorige toestand. Testbrowser: npm run check, npm test, npm run build; GitHub Actions voert daarnaast scripts/test-browser.mjs uit met Chromium en HTTP-server.

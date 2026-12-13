# Fitness Manager

Persoonlijke trainingsapp voor laptop en iPhone met fitness, voetbal en andere sportactiviteiten in één kalender. De ontwikkelversie staat op featurebranches. Zie [PRODUCT.md](PRODUCT.md#roadmap-0200) voor de roadmap en [CHANGE.md](CHANGE.md) voor de teststatus.

De integratiebranch `feature/release-audit-020` bevat 0.20.0-dev.11.1. De privéapp op bart-ai blijft op de goedgekeurde dev.7.1. [Audit, testdekking en herstel](AUDIT-020.md) beschrijft de grenzen van de ontwikkelversie.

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

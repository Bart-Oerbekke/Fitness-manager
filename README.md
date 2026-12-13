# Fitness Manager

Persoonlijke trainingsapp voor laptop en iPhone met fitness, voetbal en andere sportactiviteiten in één kalender. De ontwikkelversie staat op featurebranches. Zie PRODUCT.md voor de roadmap en CHANGE.md voor de teststatus.

## Start lokaal
Node 22 en Python 3. Open een checkout van deze branch en voer uit:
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
Zie PREVIEW.md voor de gratis Vercel-preview. `npm run build` maakt een afzonderlijke dist-map met uitsluitend appbestanden. Nog geen deployment.

## Lokale opslagreview
De IndexedDB-versie staat alleen op de featurebranch totdat expliciet publicatieakkoord is gegeven. Start via npm start en gebruik fictieve gegevens. Test migratie met een bestaande localStorage-snapshot, maak een export, open de app offline na een eerste online bezoek en verifieer dat afgeronde opslagtransacties na herladen blijven bestaan. Herstelimport controleert de inhoud en bewaart de vorige toestand. Testbrowser: npm run check, npm test, npm run build; GitHub Actions voert daarnaast scripts/test-browser.mjs uit met Chromium en HTTP-server.

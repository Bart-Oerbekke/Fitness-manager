# Fitness Manager — technische architectuur

## Huidige architectuur voor 0.20.0

De privé-PWA op bart-ai gebruikt Tailscale Serve en de bestaande ChatGPT-koppeling. Op 13 december 2026 is dev.11.1 (`299d99b`) na installatieakkoord op dezelfde privé-origin geactiveerd. Dev.7.1 (`a0389e2`) is als herstelversie bewaard. De ontwikkelbranch bevat dev.8 tot en met dev.11.1 met optionele synchronisatie tussen IndexedDB en SQLite op dezelfde VM. Zie [gegevensstroom en herstel](#dev8--gegevensstroom-en-herstel) en [audit](AUDIT-020.md). De oude plannen voor een publieke database en Apple-login gelden niet voor deze persoonlijke installatie.

De onderstaande oorspronkelijke architectuur en de gedateerde tussenstappen beschrijven de ontwikkeling vanaf 24 november. Bij tegenstrijdigheden gelden de nieuwste versieafspraken.

## Architectuur
- PWA met standaard HTML, CSS, ES modules, Web App Manifest en service worker. Node 22 voor tests, Python 3 voor lokale HTTP-preview. Geen npm-afhankelijkheden, geen bundler, geen tracking. Een statische hostingbuild kopieert alleen expliciete appassets naar dist. Voor deze persoonlijke app is een framework nog niet noodzakelijk; domeinfuncties blijven los van DOM en opslag.
- src/core.mjs: pure trainingsregels (setvalidatie, kopiëren, richtwaarden, weekplanning, historie, sporttijd). src/app.mjs: schermen en tijdelijke localStorage-adapter. src/library.mjs: 118 handmatig samengestelde namen met spiergroep/apparatuur; geen externe media. src/style.css: goedgekeurde donkere kaartstijl.
- Datamodel: bibliotheekoefening (stabiele ID), workouttemplate met geordende oefenconfiguraties, programma met herhaalregels en week-overrides, geplande activiteit met eigen UUID, actieve sessie met snapshot van richtwaarden, afgeronde sessie met werkelijke sets/duur. Historie onafhankelijk van template. Bodyweight en Each expliciet. Dumbbellkg per stuk.
- Lokale versie bewaart fictieve data in localStorage (één versieerbaar document); service worker cachet alleen app-shell. Geen accountbeveiliging in deze versie. Geen echte trainingsdata gebruiken in lokale testversie. Lokale opslag kan gewist worden; JSON-export is mogelijk, import/herstel nog niet. Meerdere tabs kunnen elkaar overschrijven.
- Toekomstige productie: IndexedDB voor lokale records en outbox, versieerbare server-API met PostgreSQL. Per gebruiker eigenaar-ID en autorisatie op alle tabellen, geen publiek leesbare trainingsdata. UUID's en unieke mutation-ID voor idempotente synchronisatie; serverrevision/optimistische concurrency; conflicten expliciet afhandelen en afgeronde sessies niet stilzwijgend overschrijven. Offline afmelden en accountwisseling wissen/isoleren lokale gegevens; authenticatie verversen zodra online. Dit contract is ontwerp, nog niet geïmplementeerd.
- Sign in with Apple vereist externe configuratie (App ID, Services ID, domein, callback en servergeheim). Login op server, sessie met veilige HttpOnly/Secure/SameSite-cookie indien gekozen backend dit ondersteunt. Geen private keys in repo of browser. Database/hostingprovider en kosten vooraf afstemmen. Geen infrastructuur ingericht.
- AI/HealthKit/Bridge-import zijn vervolgwerk. AI krijgt alleen geautoriseerde relevante records, expliciete bevestiging van bewerkbaar schema, geen directe schrijfrechten.

## Lokaal uitvoeren
Node 22 en Python 3. Vanuit checkout: npm run check; npm test; npm start. Open http://localhost:8000. Geen installatie nodig. Gebruik fictieve data. HTTPS of localhost vereist voor service worker; fysieke iPhone heeft een afzonderlijk goedgekeurd bereikbaar HTTPS-previewadres nodig.

## Controles
| Controle | Commando/methode | Status |
| --- | --- | --- |
| Syntax | npm run check | CI ingericht; syntax ook via JS-parser in connectoromgeving gecontroleerd |
| Domein | npm test | 9 scenario's; testbestand ook met eenvoudige JS-testadapter uitgevoerd, alle geslaagd |
| Browser | Safari/iPhone: 375/390/430 px; keyboard, focus, offline, opslag, navigatie | open |
| Toegankelijkheid | focus, semantiek, contrast, zoom en labels handmatig en geautomatiseerd | open |
| Beveiliging | Apple-login, autorisatie, sync/replay/accountisolatie | niet gebouwd; blokkeert productie |

## GitHub
Branch feature/local-first-mvp; main alleen na mergeakkoord. Workflow .github/workflows/checks.yml, check Syntax and domain tests, PR en push op main/featurebranches, contents: read, geen deployment. Branchbescherming en vereiste checks nog niet geverifieerd of gewijzigd. Geen bestaande workflows op main aangetroffen. CI-foutdetectie nog niet aangetoond met een bewust falende run.

## Preview en release
Lokale preview via bovenstaande startstappen. Vercel Hobby-preview voorbereid met vercel.json en scripts/build.mjs; geen publiek bereikbaar previewadres, geen productieomgeving of automatische deployment ingesteld. Zie PREVIEW.md. De gebruiker heeft al een Apple Developer- en Expo-account; Expo is voor de huidige PWA niet vereist. Externe preview/hosting, Apple Developer en database pas na afzonderlijk akkoord over kosten en doelomgeving. Publicatie pas na iPhone-test, auth/sync-test, review en versiegebonden akkoord. Herstel: vorige goedgekeurde appversie en afzonderlijk gevalideerde databasemigratie/back-up (nog te ontwerpen).

## Eerste externe testdeployment — 24 november 2026
- Gebruiker gaf opdracht de testomgeving voor te bereiden en koppelde Vercel. Afzonderlijk project fitness-manager-preview, zonder Git-integratie of automatische deployments. Geen betaalde add-ons, upgrade of domein aangeschaft; bestaand teamabonnement niet zichtbaar via team-API, werkelijke facturatie niet geverifieerd.
- Handmatig gedeployed vanaf exact GitHub-snapshot d14314f682ea9f2673de887a5d758a1b98240d7a, 12 bronbestanden, build allowlist 8 publieke appbestanden. Deployment dpl_GXss6Pbd2LpUDzNPWbfY2Sv8GLxe, READY. URL https://fitness-manager-preview.vercel.app. Vercel retourneerde target production bij eerste deployment ondanks weggelaten target; dit is uitsluitend het afzonderlijke testproject, niet een vrijgave van main of productieapp. Geen merge, promotie of automatische Git-koppeling.
- Buildlogs bevestigen npm run check, npm test (9 geslaagd, 0 mislukt), npm run build. Geauthenticeerde HTTP-controle van /, /manifest.webmanifest, /src/app.mjs en /sw.js: 200. Geen echte Safari/iPhone-interactie of offline test uitgevoerd. Vercel Authentication behouden; gebruiker kan mogelijk moeten inloggen. Alleen fictieve data, geen Apple-login/cloudsync.

## UX-revisie 3 en cloudvoorbereiding
Zie CLOUD.md en database/fitness_state.draft.sql voor voorgestelde Supabase Free + Apple OAuth/PKCE. SQL is alleen ontwerp, niet uitgevoerd. Bestaande localStorage-key blijft; favorieten en recente oefeningen zijn optionele arrays, bestaande data behouden. Geen cloudproject, account of paid upgrade ingericht. Service worker shell v3.

## Testdatabase ingericht — 24 november 2026
- Gebruiker autoriseerde uitsluitend €0 extra, organisatie Wim-11, Frankfurt. Supabase bevestigde Free en offerte 0 per maand. Project fitness-manager aangemaakt, ACTIVE_HEALTHY, eu-central-1, PostgreSQL 17. Geen betaalde upgrade of domein.
- Migratie initial_fitness_state, provider-versie 20261124131542, vastgelegd onder supabase/migrations. Afgedwongen RLS en eigenaarspolicies op public.fitness_state; anon heeft geen SELECT, authenticated geen DELETE of wijziging eigenaar. Trigger controleert revisies en laatste mutation-ID. Payload heeft basisstructuur- en groottevalidatie; diepe domeinvalidatie en applicatie-autorisatie blijven open.
- SQL-test met twee synthetische auth.users, role authenticated en gesimuleerde JWT-claims, één rollback-transactie: eigen insert/read/update, cross-account insert/read/update geweigerd, stale CAS 0 rows, revision jump/laatste mutatie replay geweigerd, ongeldige payload geweigerd, DELETE en anon SELECT geweigerd. Na rollback 0 gebruikers, 0 records. Security Advisor: geen lints. Geen echte JWT-login/API-integratietest.
- Apple-provider niet ingeschakeld: Apple Developer Services ID en signing key/client secret moeten door gebruiker in eigen accounts worden geconfigureerd. Exact Supabase-domain/callback in persoonlijk dashboard; geen sleutels of accountgegevens in publieke repo. App Site URL en redirect allowlist: bestaande stabiele Vercel-test-URL. Zie Apple en Supabase officiële docs. Geen clientauth/sync aangesloten. Geen gebruikersdata importeren tot end-to-end getest. Geen Vercel-deployment of main-merge.

## IndexedDB en offline opslag — fase na UX 0.3
- Gebruiker stelt Apple-login en cloudsynchronisatie uit. Supabase niet gewijzigd; geen koppeling, geen account of netwerkverkeer naar de database. Lokale testdata blijven op dit apparaat. Geen extra diensten of kosten.
- Nieuwe module src/storage.mjs: lokale IndexedDB database fitness-manager-local, objectstore state, record preview. Bestaande localStorage key fm-local-preview-v1 wordt bij eerste start binnen één transactie gekopieerd. Originele sleutel blijft ongewijzigd als terugvalkopie. Bij nieuwe writes via een oudere appversie wordt divergentie gedetecteerd bij het openen; geen automatische samenvoeging. Export vóór rollback vereist; oudere app ziet nieuwe IndexedDB-mutaties niet.
- Versie 1 van payload blijft compatibel, optionele favorieten/recent genormaliseerd; basisvorm gecontroleerd. Save queue kopieert ieder snapshot vóór async schrijven, revisie-CAS in dezelfde transactie, succes pas bij oncomplete. Bij conflict of opslagfout stopt de queue en worden invoer en navigatie geblokkeerd; herstelbestand bevat huidige gegevens, legacy snapshot en waar beschikbaar de conflicterende opgeslagen versie. JSON-export is handmatig, automatische restore/import nog niet geïmplementeerd. Geen stilzwijgende reset of automatische overschrijving. Bij abrupt afsluiten tijdens een nog lopende transactie kunnen de laatste wijzigingen verloren gaan. Browseropslag is geen gegarandeerde permanente back-up; persist-aanvraag is optioneel en browserafhankelijk.
- Service worker v4 cachet uitsluitend de statische app-shell inclusief opslagmodule, versiegebonden cache, cache-first navigatie voor startpagina; update wacht op sluiten oude clients. Geen private gegevens in cache. Eerste online bezoek nodig. iPhone/Safari vliegtuigmodus, geïnstalleerde PWA, update/rollback, keyboard en opslagquota blijven fysieke testpunten. Geen productieclaim.

## Kalender- en setfeedback
calendarDisplayItems is uitsluitend presentatie; weekSummary gebruikt calendarItems voor actuals en planning, zodat verwijzingen niet dubbel tellen. removeSessionSet wijzigt alleen actieve snapshot, nooit template of historie. Service worker v5, geen wijziging aan IndexedDB-contract.

## Formulieren
Gedeelde veldcomponenten in app.mjs en CSS; name/id en FormData-contract behouden. SW v6, geen datamigratie. Chromium-test controleert geometrie, units, numeric inputmode en herhalen.

## Appupdates
SW v7/app 0.6.0. Register updateViaCache none, check bij start/online/zichtbaar en handmatig. Wachtende SW ontvangt expliciete FM_ACTIVATE via MessageChannel, alleen één windowclient in scope. UI bevriest en save queue wordt geflusht vooraf; geen IndexedDB/cachedata reset. Controllerchange herlaadt expliciet verzoek; bij meerdere vensters sluiten en opnieuw proberen. Oudere versies zonder updateknop moeten eenmalig normaal SW-lifecycle doorlopen. CI simuleert volgende release door tijdelijk appversie/cache in disposable checkout te wijzigen, controleert behoud van offline record na reload, herstelt bronbestanden. Geen nieuwe afhankelijkheden.

## Upgrade 0.7 — implementatieplan
Additieve optionele velden in bestaand version:1 payload: warmupCount/warmupReps op template, warmup boolean op log, supersetNext op template en session pair IDs afgeleid uit aangrenzende oefeningen, skipped op sessieoefening, rpe op historie en recovery array. Geen DB-versieverhoging, geen cloud. Oude records zonder velden blijven geldig; behoud onbekende data. Pure domeinhelpers voor sessiemutaties, rondetimer, progressie, belasting en herstelvalidatie. Test oude data, afgevinkte sets, koppelingen, ontbrekende waarden en offline browserflow.

## Upgrade 0.8 — plan
Additieve templatevelden mode, setTargets, instructions en optionele muscle-snapshot; bestaande rep-veld slaat bij mode time seconden op en wordt als zodanig gelabeld. setTargets worden bij snapshot naar log.target gekopieerd; oude logs houden fallback. Circuit via bestaande supersetNext-keten, pairId op sessiesnapshot; koppelingen alleen aangrenzend. Herstel via strikt gecontroleerde JSON-parser (limiet 10 MiB), bestaande DB-versie 1, aparte restoreBackup op record, zelfde CAS-transactie. Queue flush vóór restore; UI blokkeert tijdens herstel; db pas vervangen na commit. Geen wijziging van legacy-sleutel of cloud. CI: domein, opslagtransactie/afwijzing, bestaande browserflow en nieuwe builder/dashboard/import- en PR-scenario's.

### Presentatiefeedback 0.8
Geen wijziging aan domein-, opslag- of updatecontract. Detailsdialoog leest bestaande sessiesnapshot/preview en muteert niets. Browserregressie controleert individuele placeholders, afwezigheid extra metadata in kaart, opvraagbare details en kg-vrij spiergroepweekoverzicht.

## Navigatie 0.9
View today/agenda gescheiden, routes voor agenda-today, agenda-add en library-open. Kalenderselectie blijft onafhankelijk van echte dag; planningsacties terug naar Agenda. Historie/preview/back-contexten in geheugen, geen persistent schemawijziging. Inline SVG in app.mjs, geen buildassets of dependencies. SW v10. Browsercheck nieuwe tabs, iconen, bibliotheekroute, mobiel geen horizontale uitloop, offline kalender en bestaande trainingsflow/restore/update.

## Beheer 0.10
Additief archived boolean op programma/workout; geen DB-versiewijziging. Zichtbare events afgeleid van archiveerstatus (toekomstige onvoltooide events verborgen, actieve/voltooide behouden). Planning reconciliatie houdt bestaande passende ids, beschermt verleden/actieve/voltooide. Bij programmaverwijdering behouden events loskoppelen; bij workoutverwijdering historische snapshots onafhankelijk. Historieconcept in geheugen, bibliotheekreturn history; validatie vóór één queued snapshot. Back-upvalidator accepteert optionele velden. Geen netwerk of nieuwe services.

## UX 0.11
Alleen app.mjs, style.css, service-worker cache v12 en tests. Geen wijzigingen aan core.mjs/storage.mjs/gegevenscontract. Programmaweek is tijdelijke viewstate, geen opgeslagen data; bediening hergebruikt bestaande acties. Focusherstel bij rerender voor periodeselectors; echte buttons en aria-labels. Lokale iconen zonder dependency. Browsergeometrie en keyboard CDP op 320–430px; regressies bestaande testflow. Geen nieuwe externe diensten.

## Exercise Library 0.12
Losse read-only module op bestaande ID's; geen schemawijziging. PNG-afbeeldingen onveranderd uit Everkinetic/data commit 446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6 onder CC BY-SA 4.0, bronvermelding en licentie per detail plus LICENSES.md; alleen bekeken poses, met variantlabel. Geen overname foto's met onduidelijke herkomst. Eigen Nederlandse tekst, bronverwijzingen naar NASM; geen video herhosting. Build en service-worker v13 bevatten lokale media. CI controleert ID's, alternatieven, bron, assets, offline detail en bestaande picker. Uitbreidbare dataset; niet alle standaardoefeningen hebben gecontroleerd materiaal.

## Exercise Library 0.13 vervolg
Additieve detaildataset, 118 bestaande ID's ongewijzigd. Nieuwe illustraties in bestaande offline manifest en build. Geen extra afhankelijkheden of diensten; bestaande videolinks behouden. Algemene bronregisters gelabeld, volledige individuele externe inhoudsvalidatie en fysieke iPhone-review nog open.

## Lokale coachproef 0.20.0-dev.1
Pure footballCoachWeek in core.mjs leest bestaande events/history/recovery; geen mutaties, afhankelijkheden, backend, tokens of opslagmigratie. Datumgebaseerde voorzichtige heuristiek, geen AI-model. Bestaande builder verwerkt expliciet bevestigd concept. Dezelfde opslag- en back-upcontracten blijven gelden; service worker shell v31. CI domein- en browsertests. Geen modelintegratie tot een geautoriseerde kosteloze authenticatieroute is bevestigd.

## Coach 0.20.0-dev.2
footballCoachPrompt selecteert begrensde lokale data zonder record-ID's of notities, geen netwerkverzoek. Gebruiker kopieert expliciet naar ChatGPT; parseFootballCoachReply valideert strikt JSON, bekende oefeningen, lage maxima en actuele readiness. Onbetrouwbare AI-output wordt geescaped; concept gebruikt bestaande builder. Geen tokens, API, backend, opslagmigratie of kosten. Service worker v32. Directe gehoste Sign in with ChatGPT vereist ondersteunde clientregistratie; nog niet aangesloten.

## Coach 0.20.0-dev.3
Afzonderlijke desktop-wrapper, officiële gepinde DevKit lokaal installeren, OS-versleuteling verplicht, sandbox/context-isolatie en vaste IPC. Geen token in browser, geen externe API-route in Vercel. Geen netwerkluisteraar behalve SDK-loopback OAuth. Eigen IndexedDB, geen migratie. Zie desktop/README.md. Mocktests valideren adapter, geen bewijs van echte login of Electron-smoke. Toekomstig iPhone-pad vereist apart ontwerp.

## VM credential transfer (dev.3 tooling)
vm/README.md documents staged secure transfer per official SIWC VM guide. Pinned internal ConnectionStore; Windows DPAPI staging, encrypted recipient-specific transport, systemd-creds --user host encryption, unique VM host ID, no plaintext credential export; no overwrite, no remote web listener. Synthetic test only; verify real OS and sign-in before use. App build asset allowlist unchanged.

## Private coach backend 0.1.0
Node HTTP loopback 8787, trusted local Serve proxy owner identity, strict same-origin writes, explicit consent, bounded body/output and model allowlist, one concurrent operation; no storage or additional dependencies. Separate fixed synthetic question test page. Preserve existing SDK credential store. See vm/COACH.md. No actual PWA origin change or migration.

## Private mobile coach dev.4
Shared build allowlist, private /app/ static assets behind existing same-owner Tailscale checks; separate /app/ worker scope, API never cached by worker. Relative same-origin API adapter only on HTTPS .ts.net /app/; no cross-origin or paid fallback. Existing bounded JSON/guardrails, explicit consent, discard response on changed context, no schema changes. Old origin stays intact; explicit backup export/import only. VM dist built before service restart; root test page remains.

## Coach dev.5
New pure coach-chat module: bounded profile/history, explicit curated exercise ID allowlist and per-exercise/aggregate constraints, exact JSON, no model weights, locally generated workout IDs. Add optional coachChat object to existing version-1 payload (no IndexedDB version change), normalize on load/import, include in backup. Context consent separate versioned localStorage flag, not restored from backup; explicit send only, revocable, unchanged provider session and owner-only API checks. No cloud history, no new dependency, no paid fallback. Last 6 turns sent, max 30 stored, no chat from ChatGPT account imported. Old offline/public handoff unchanged, service worker v35. Conditional generic workout is not same-day clearance. Profile optional blank rather than assumptions.

## Foundation dev.6
Fix private PWA mistaken for Electron by initUpdates. SW v36 with bounded six-asset precache batches and complete-shell activation, build checks matching allowlist; lazy image loading preserves offline media. Foreground-only one-second timer; auto update checks limited to five minutes, explicit checks bypass; model status reuse 60s when reopening coach. Queue starts immediate first write and coalesces only unstarted cumulative snapshots, all acknowledgements after actual commit; CAS and fail-closed behavior retained, strict IndexedDB durability requested where supported. Pagehide/hidden flush best effort, no promise against OS killing uncommitted transactions. Backup module validates candidates separately, no automatic restore, existing backup validator and one previous restore copy retained. No DB version change. Server no longer requires live SDK session for owner-only static assets; model routes remain fail-closed and rate-limited. No new dependencies. Build stages before replacing dist; branch-local Vercel auto-deploy disabled for feature/stability-ux-020; existing cloud settings not changed.

Foundation media optimization: production build hashes all shell bytes for cache identity and SHA-256 fingerprints of unchanged licensed PNGs. Service worker v37 hashes cached candidate bytes before reuse; unknown/changed/corrupt media fetched normally, current code always fetched, no API caching; complete offline shell required. Source-mode development has no fingerprints and downloads full shell. No illustration content or rights changed. Synthetic private HTTPS test updates actual built assets and asserts only one changed image fetched, then offline active workout resumes.

## iPhone Experience dev.7
UI-only iphone-ux.mjs with pure keyboard/motion/summary helpers, existing visualViewport integration, best-effort focus restoration after dialogs and bounded animations. SW v38 and build allowlist retain verified media reuse. Existing storage/coach API/consent/update guards untouched. Branch Vercel deployment disabled as before. No data migration. Physical iOS Safari keyboard and VoiceOver, visual polish and haptics require device validation.

## dev.7.1
UI-only route labels and Today structure, actual date/agenda/core coach reused. No new dependencies, storage/schema/API changes, external images or network services. SW v39; manifest theme changed only, existing origin/ID/scope preserved. Branch deployment remains disabled. Browser navigation tests updated for Settings via Training and new week strip; preserve old regression assertions where behavior unchanged.

## Desktop & Sync dev.8 stage 1
No external service. Isolated Node SQLite module vm/sync-store.mjs uses private 0700 directory and 0600 file, FULL synchronous transactions, bounded backup validation, revision CAS and last-mutation retry, previous snapshot in same transaction. Requires Node >=22.13 (VM Node 24). It is not imported by the HTTP service and no data are written by the app. Next implement authenticated same-origin routes, durable local sync metadata, explicit initial seed/pull, conflict review and offline reconciliation without silently losing records; validate all local payload variants before enabling. Previous snapshot is not independent disaster recovery. No provider consent, tokens or local chat/profile are synchronized. SW v40 for desktop CSS preview; Vercel disabled on feature branch. Browser test version fixtures adjusted; desktop visual and cross-device tests outstanding.

## Dev.8 — gegevensstroom en herstel

Node 24 op bart-ai, dezelfde owner-controle en loopbackproxy. Privémap ~/.local/share/fitness-manager (0700), training.sqlite (0600), buiten Git en de coachmap. Het openen van de opslag verifieert de eigenaar. De PWA werkt lokaal als SQLite uitvalt. /api/sync gebruikt no-store, een eigen requestheader, exacte POST-origin, 90 verzoeken per minuut en de 10 MiB-limiet voor trainingsdata. De database bevat leesbare persoonlijke trainingsgegevens en valt onder de bestaande beveiliging van de VM.

De versie-1 IndexedDB-rij bevat de laatste cumulatieve lokale toestand, de gezamenlijke basis en hoogstens één onveranderlijk uitgaand verzoek. Wijzigingen tijdens een verzoek staan duurzaam in de nieuwere lokale toestand. De server bewaart ontvangstbewijzen, controleert revisies binnen BEGIN IMMEDIATE en vergelijkt SHA-256 bij lezen. De client controleert het antwoord inclusief de volledige inhoud. Samenvoegen gebeurt per ID, voor herstel per datum, voorkeuren per lijst. Dubbellogging en ongeldige koppelingen vragen om een keuze voor de gehele dataset. Na herverbinding, opslaan en terugkeer naar de app of elke 15 seconden op een veilig scherm wordt opnieuw vergeleken. Laatste lokale transacties moeten voltooid zijn. Training, belangrijke concepten en open formulieren blokkeren toepassing.

Koppel in Instellingen eerst het bronapparaat na eigen export. Vergelijk bij koppelen de aantallen. De lokale kopie van vóór de eerste koppeling blijft exporteerbaar. Ook de toestand vóór conflictkeuze en de vorige serverrevisie zijn exporteerbaar. Gebruik voor herstel de bestaande gecontroleerde import. Die stopt synchronisatie, waarna koppelen een nieuwe vergelijking vraagt. Een serverexport bevat alleen trainingsgegevens. Bewaar een afzonderlijke privé-export inclusief lokale coachinhoud voor volledig herstel. Een eerdere revisie in hetzelfde bestand beschermt niet tegen verlies van de VM. Bij een andere database-identiteit of teruggelopen revisie stopt de client. Controleer de kopieën vóór ontkoppelen en herkoppelen. Voor fysieke migratie en uitrol is afzonderlijk akkoord nodig.

## Dev.9

De rondeactie werkt op alle aangrenzende gekoppelde oefeningen, binnen de bestaande limiet van 30 sets. De actieve training gebruikt de bestaande logs en extra/warmup-vlaggen. Alleen gewijzigde kaarten worden vervangen. Geen wijziging aan het back-upformaat.

## Dev.10

Het chatcontract accepteert optioneel weeks binnen workout. De parser toetst iedere week opnieuw aan de oefenlimieten. Lokale code genereert IDs en een bestaand programmaschema met weekoverrides. Expliciete kalenderverplaatsingen en annuleringen voegen alleen datum, sporttype, oud/nieuw moment en een interne ID toe aan changes. Het ID gaat niet naar de coach. Recente wijzigingen zijn beperkt tot 24 in de context, de komende zeven weken bevatten na de eerste week alleen een samenvatting. Contexttoestemming v2 wordt afzonderlijk gevraagd. Authenticatie en het SDK-pad blijven apparaatgebonden.

## Dev.11 en verkenning van externe gegevens

`src/analysis.mjs` berekent acht kalenderweken uit de bestaande historie. Uitvoering telt op de werkelijke datum, nakoming op de geplande datum. Minuten met RPE vormen de noemer voor de gemiddelde intensiteit. Volume volgt de bestaande berekening per spiergroep. De programmaanalyse vergelijkt dezelfde oefenvariant op verschillende dagen, zonder warming-ups of overgeslagen oefeningen.

Voorlopige technische verkenning zonder accountkoppeling of nieuwe kosten. De gekoppelde bronnen waren tijdens de audit vanaf de ontwikkelomgeving niet opvraagbaar (HTTP 403). Controleer actuele rechten, voorwaarden, API-versie en quota vóór een implementatie.

- [Apple HealthKit](https://developer.apple.com/documentation/healthkit) vraagt een native iOS-component en toegangsrechten per datatype. De PWA heeft geen directe toegang. Overweeg een losse, alleen-lezen import voor workouts en slaap, met bron-UUID en incrementele updates. Het aparte Expo-prototype blijft intact.
- [Strava](https://developers.strava.com/docs/authentication/) past bij hardloopsessies via OAuth en de minimaal benodigde leesrechten. Begin met handmatig gestarte incrementele import binnen de limieten. Een externe webhook vereist een bereikbare callback en past niet zonder meer bij de privéserver.
- [WHOOP](https://developer.whoop.com/docs/developing/getting-started/) biedt via OAuth en API v2 herstel, slaap, cycli en workouts. Houd subjectief herstel apart van de providerscore. Koppel alleen gescoorde metingen met bekende tijdzone en meetperiode.

Bewaar externe tokens buiten de trainingsdatabase op de server. Gebruik bron, sporter en extern activiteits-ID als unieke sleutel. Laat overlappende registraties uit meerdere bronnen beoordelen. Behandel gewijzigde tijden, ingetrokken toestemming, verwijderingen en mislukte imports expliciet. Deel geen extra gegevens met de coach zonder herbeoordeling.

## Dev.11.1 — synchronisatiecontrole

De server accepteert alleen complete lijsten. Een ongewijzigd antwoord bevat uitsluitend instantie, mutatie-ID en revisie, die alle drie moeten overeenkomen. Een onbevestigde verzending moet bij een gelijk gebleven revisie eerst worden afgehandeld, ook wanneer de lokale bewerking inmiddels ongedaan is gemaakt. Daarna kan de nieuwe toestand worden verzonden. Conflicten worden per registratie beoordeeld en de combinatie wordt opnieuw gevalideerd. Dubbele afronding of incompatibele programma-agenda’s vereisen een complete versie. De lokale herstelkopie blijft beschikbaar.

De reproduceerbare browserproef in `scripts/test-browser.mjs` gebruikt een tijdelijke map, een lokaal certificaat en een gesimuleerde Tailscale-proxy. Voer uit na de build met de lokale HTTP-server op poort 8000 en Chromium via CHROME_BIN. Gebruik een schone ontwikkelcheckout. De updateproef vervangt en herstelt tijdelijk de appversie en workercachenaam in de bronbestanden.

## Dev.11.2 — schermen en navigatie

`src/app.mjs` kiest de hoofdactie met de bestaande agenda, trainingsstatus en historie. De weekgrafiek gebruikt alleen uitgevoerde activiteiten uit de historie. Het overzicht, de sportbelasting en de spiergroepen delen de gekozen maandag en begrenzen vooruit bladeren tot de huidige week. De achtweekse trends blijven gerekend vanaf de huidige week.

`progressDetail` maakt alleen de gekozen analyse aan. Het onderwerp is onderdeel van de sleutel voor de scrollpositie. Terug vanuit een oefening herstelt de betreffende analyse. De serviceworker gebruikt `fitness-manager-shell-v46`. Het opslagformaat, de synchronisatie, de coachverbinding en het native prototype blijven gelijk.

## Dev.11.3 — lokale daggrens

De hoofdkaart gebruikt de agenda van de lokale datum. Een verwijzing naar een resultaat op een andere datum telt niet als voltooiing van vandaag. Toekomstige afspraken openen vanuit Binnenkort de bestaande detailweergave. Bij terugkeer naar de app en na lokale middernacht wordt de datum opnieuw gecontroleerd. Een geopend dialoogvenster blijft intact en na sluiten volgt de controle alsnog.

De coachregel is lokale interfacetekst. Alleen een tik opent de bestaande coach. Dit voegt geen AI-aanroep, gegevensuitwisseling of wijziging aan de toestemming toe. De serviceworker gebruikt `fitness-manager-shell-v47`. Het gegevensformaat blijft gelijk.

## Dev.12 — Gespreksopslag en privacy

- De client gebruikt cache `fitness-manager-shell-v48`. De lokale migratie zet `coachChat.turns` om naar één gesprek met dezelfde berichten en workoutkoppelingen. De eerste bericht-ID geeft dezelfde geïmporteerde geschiedenis op twee apparaten een stabiele identiteit. De ongewijzigde oude toestand blijft als `coachBackup` apart exporteerbaar. Conversie, herstelkopie en revisieverhoging gebruiken één IndexedDB-transactie. Een afgebroken transactie laat de vorige rij intact. Herstel accepteert beide formaten, schakelt alle synchronisatiekoppelingen uit en trekt lokale deeltoestemming in.
- De directe Coach gebruikt het huidige sportprofiel, trainingscontext en maximaal zes recente vraag-antwoordparen van het geopende gesprek. Een gekozen verwijzing voegt één specifiek eerder paar toe tot een geslaagd antwoord. De verwijzing bevat lokaal alleen ID’s. Bij een verdwenen bron is eerst ontkoppeling nodig. Bewaarde berichten worden niet meer na 30 vragen afgekapt. Antwoorden krijgen beperkte tekstopmaak nadat individuele tekstfragmenten zijn ontsmet.
- De privédienst biedt naast `/api/sync` de routes `/api/sync/profile` en `/api/sync/threads` met dezelfde eigenaar-, herkomst- en revisiecontrole. Beide hebben een eigen SQLite-bestand in de bestaande privémap, een eigen ontvangstregister en een vorige revisie. De bestandsnamen zijn `coach-profile.sqlite` en `coach-threads.sqlite`. Bij een latere installatie zijn de bijbehorende client- en servermodules samen vereist. De serviceworker bewaart geen API-antwoorden.
- Een gekoppeld onderdeel gebruikt een strikt gevalideerd gegevensmodel van maximaal 4 MiB. Het profiel is één record. Verzonden gesprekken worden per ID vergeleken met de gedeelde basis. Gelijklopende wijzigingen van hetzelfde gesprek vereisen een keuze. Per onderdeel blijft een lokale kopie van vóór de laatste bevestigde koppeling of conflictkeuze beschikbaar. Een externe verwijdering bewaart een bestaand lokaal concept. Lege gesprekken, concepten, lokale selectie, modelkeuze, AI-toestemming en inloggegevens maken geen deel uit van de servergegevens. Vrije tekst van een verzonden gesprek gaat wel mee.
- Offline wijzigingen blijven in de lokale toestand. De client bewaart de exacte mutatie vóór verzending en controleert bij een verloren antwoord de ontvangst. Lopende trainingen, invoer, dialogen, schrijfacties en actieve coachverzoeken blokkeren toepassing van binnenkomende wijzigingen. Een revisieverschil voorkomt dat een ander tabblad onopgemerkt wordt overschreven.

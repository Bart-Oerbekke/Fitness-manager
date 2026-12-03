# Fitness Manager – lokale AI-coach (0.20.0-dev.3)

De officiële [Sign in with ChatGPT DevKit](https://github.com/openai/sign-in-with-chatgpt-devkit) wordt uitsluitend lokaal gebruikt voor dit persoonlijke, niet-commerciële project. DevKit-licentie en third-party-licenties blijven van toepassing; de SDK wordt niet gekopieerd naar deze repository of naar Vercel. Geen API-key of betaalde fallback.

## Eerste lokale test

Vereisten: eigen desktop/laptop met Node.js 22.12+ en Git, werkende OS-versleuteling (macOS Keychain, Windows DPAPI, of ondersteunde Linux keyring), internet voor installatie en login. Geen publiek bereikbare server. Start met fictieve trainingsgegevens.

Voer in dezelfde bovenliggende map uit (als Fitness Manager al aanwezig is, gebruik de bestaande checkout):

```sh
git clone --branch feature/stability-ux-020 https://github.com/Bart-Oerbekke/Fitness-manager.git
git clone https://github.com/openai/sign-in-with-chatgpt-devkit.git
cd sign-in-with-chatgpt-devkit
git checkout 0a36fefeb913055c8c7a1a29b63d82b96b2e841a
npm ci
npm run build -w @siwc/local
cd ../Fitness-manager
node desktop/start.mjs ../sign-in-with-chatgpt-devkit
```

Open Vandaag > Personal Trainer > Verder met ChatGPT. Log zelf in via het geopende officiële browservenster, kies je persoonlijke account en verleen toestemming voor gebruik van je ChatGPT-abonnement. Kies een beschikbaar model, bekijk de te delen gegevens en verstuur de vraag. Het antwoord komt terug in de coach; een workoutvoorstel vereist afzonderlijke bevestiging en opslag. Gebruik beheren opent de officiële instellingen. Verbreek de verbinding als je de proef wilt stoppen.

De desktop heeft eigen IndexedDB-opslag en een aparte app-datafolder; de iPhone/Vercel-opslag verandert niet. Voor een test met bestaande data exporteer je eerst een back-up in de oude app; importeer deze uitsluitend op het nieuwe apparaat en controleer de inhoud. Geen automatische synchronisatie.

## Grenzen

Dit is een eerste lokale integratie, niet een mobiele of extern gehoste AI-verbinding. De bestaande PWA gebruikt nog de handmatige handoff. Er is geen remote bridge, geen openbaar AI-endpoint en geen overdracht van credentials naar Vercel, browser, GitHub of chat. De officiële SDK beheert OAuth, PKCE, identiteitsvalidatie, scopes, refresh en OS-versleutelde opslag. De renderer krijgt alleen beperkte IPC-methoden; de hoofdprocessen valideren afzender en model. Er is geen betaalde API-fallback. De fysieke login, OS-opslag en echte modelaanroep moeten nog op een eigen apparaat worden geverifieerd; CI gebruikt synthetische SDK-adaptertests.

OpenAI documentatie:
- https://developers.openai.com/siwc/token-sharing-open-source
- https://developers.openai.com/siwc/token-sharing-open-source/sign-in
- https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference
- https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt

Voor iPhone is een apart ondersteund lokaal/native runtime-ontwerp of een eigen veilig ingerichte VM nodig. Geen remote hosting, kosten of credentialoverdracht zonder afzonderlijke beoordeling.

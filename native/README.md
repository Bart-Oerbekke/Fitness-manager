# Fitness Manager Native 0.30.0
Afzonderlijk iPhone-prototype voor Expo Go; webversie 0.19.1 en haar gegevens blijven ongewijzigd.

## Windows / iPhone
Vereisten: Git, Node.js 22.13+ (of recentere ondersteunde LTS), npm, actuele Expo Go met SDK 58 en een iPhone op iOS 26+ voor Liquid Glass. iOS 16.4+ is de SDK-ondergrens, maar zonder iOS 26 geen Liquid Glass.
Gebruik de gratis Expo-accountlogin indien Expo Go daarom vraagt. Geen Apple Developer Program, EAS-build, App Store-publicatie of Mac nodig voor Expo Go uit de App Store.

Open PowerShell:
```powershell
git clone --branch feature/native-expo-030 --single-branch https://github.com/Bart-Oerbekke/Fitness-manager.git Fitness-manager-native
cd Fitness-manager-native\native
npm install
npm run setup
npm test
npm start
```
De setup laat Expo CLI de SDK-compatibele versies van de native dependencies kiezen en genereert lokaal package-lock.json. Geen globaal Expo-pakket nodig. Gebruik dezelfde gratis Expo-login in CLI (npx expo login) en Expo Go als dat gevraagd wordt. Telefoon en pc op hetzelfde wifi-netwerk; scan de QR-code met Camera/Expo Go en open het project. Bij LAN-problemen: sta Node.js toe op het privénetwerk in Windows Firewall; eventueel npx expo start --go --tunnel (kan een tunnelpakket vereisen). Geen betaalde tunnel of build nodig voor LAN.

## Scope
Vijf echte native tabs (iOS Liquid Glass via systeem), native Stack, SF Symbols, SwiftUI Lists/Sections via Expo UI, native glass buttons en GlassView alleen bij systeemondersteuning, echte Expo Haptics, dynamische systeemkleuren. Vandaag en voorbeeldtraining met invoer, afvinken, Apply to all, extra/verwijder set, absolute rusttimer, hervatten, native afrondsheet, lokale historie/records. Agenda, programma's, builder, bibliotheek, grafieken, accounts en bestaande webhistorie zijn nog niet gemigreerd. Alleen iOS doelplatform.
Trainingsregels worden rechtstreeks geïmporteerd uit ../src/core.mjs; Metro kijkt ook naar de repo-root. Geen webbron of gegevensstructuur wijzigen. Afzonderlijke SQLite-database fitness-manager-native-030.db, één snapshot atomair schrijven vóór UI-update, fouten blokkeren opslaan. Prototypegegevens zijn niet de webgegevens. Geen automatische import, migratie of cloudverbinding.

## Testen
npm test (Node-tests van de prototypeadapter, bestaande core hergebruikt).
npm run check:deps en npm run bundle:ios (Metro iOS JS-bundle, geen ondertekende iOS-build).
Fysieke iPhone-check: alle tabs, echte glassweergave (ook met Verminder transparantie), licht/donker, setinvoer en Apply to all, toetsenbord, swipe-back en hervatten, app sluiten/heropenen, rusttimer in achtergrond, afrondsheet naar beneden vegen zonder dataverlies, afronden en record in Progressie. Gebruik fictieve waarden.
Geen wijziging aan bestaande live Vercel-URL; alleen deze branch heeft automatische Vercel-deploy uitgeschakeld. Geen merge of publicatie.

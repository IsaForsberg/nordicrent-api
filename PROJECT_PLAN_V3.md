# NordicRent v3 — Projektplan

**Kurs:** Unit-testing, TDD och Jest (15 YH-p) · **Mål:** VG · **Projektet klart:** 3/1 · **Muntligt:** 5/1 om allt är klart, annars 7/1 kl. 11:20 · **Inlämning:** 8/1

> Skapad 2026-12-28. Bygger vidare på API v2 (grenen `main`, tagg `v2-start`). Arbetet görs i grenen `v3-tests`.
>
> Kryssa av efter hand: byt `[ ]` mot `[x]`. Läs snyggt med **Ctrl+Shift+V**.

---

## Schema

| Dag | Etapp | Ungefärlig tid |
|---|---|---|
| Mån 28/12 | Lektion. Sedan **etapp 1:** Jest och validatorer | 2–3 h |
| Tis 29/12 | Lektion. Sedan **etapp 2:** HTTP-tester och `createApp` | 3 h |
| Ons 30/12 | **Etapp 3:** services med mocks + TDD-cykel 1 | 4–5 h |
| Tors–fre 31/12–1/1 | Ledigt, eller buffert om något drar ut på tiden | |
| Lör 2/1 | **Etapp 4:** refaktorering av bokningsreglerna + TDD-cykel 2 | 4 h |
| Sön 3/1 | **Etapp 5:** kontroll mot databaserna, dokumentation, ZIP | 4 h |
| Mån 4/1 | Handledning. Genomgång 1–4 av muntliga | 2–3 h |
| Tis 5/1 | Genomgång 5–6, sedan muntligt | |

**Avstämning lördag 2/1 på kvällen:** är etapp 1–4 klara, satsa på den 5:e. Annars behåll den 7:e. Då finns två extra dagar, och det påverkar inte betyget.

---

## Så uppfylls kraven

| Krav i uppgiften | Var i planen |
|---|---|
| Utgångspunkt dokumenterad, v2 sparad | Etapp 1 (`v2-start`, `STARTING_POINT_V3.md`) |
| Fungerande testmiljö som inte rör riktiga databaser | Etapp 1 och 2 |
| Positiva fall, negativa fall och gränsvärden | Etapp 1 |
| HTTP-tester med Supertest | Etapp 2 |
| Mockdata och mockade beroenden | Etapp 3 |
| Äkta TDD: RED, GREEN, REFACTOR, ITERATE | Etapp 3 och 4 |
| Refaktorering i en större koddel | Etapp 2 och 4 |
| Regression: v2 fungerar som förut | Etapp 5 |
| Testat i ett tredjepartsramverk (React) | Egen övning i ShopKeeper, visas muntligt |
| README, testplan och TDD-logg | Etapp 5, men anteckna hela tiden |

**Det som skiljer VG från G** är teknisk skicklighet och en självständig, genomtänkt process. Inte antal tester eller hög coverage. Därför:

- Du ska kunna säga **varför** du valde varje test och vad som medvetet *inte* testas.
- TDD-loggen ska visa riktiga körningar, med den röda utskriften sparad.
- Varje commit ska vara ett litet steg: testet först, sedan koden, sedan refaktoreringen.
- Du ska kunna förklara all kod. Skriv därför testerna själv, och be om förklaringar i stället för färdiga lösningar.

---

## Etapp 1: Jest och validatorer (28/12)

Rena funktioner utan databas, samma teknik som i WaterMeter.

- [ ] `git tag v2-start` och `git switch -c v3-tests`
- [ ] Installera Jest: `npm.cmd install --save-dev jest`
- [ ] `npm.cmd pkg set scripts.test=jest`
- [ ] Lägg till `coverage/` i `.gitignore`
- [ ] `__tests__/equipmentValidator.test.js`
  - [ ] `dailyRate`: stoppa `0`, `-1`, `'349'`, över `99999.99` och tre decimaler. Godkänn `0.01` och `99999.99`
  - [ ] okänd status och okänt fält stoppas
  - [ ] PUT kräver alla fält, PATCH (`partial: true`) tar bara det som skickas
  - [ ] tom PATCH (`{}`) stoppas
- [ ] `__tests__/bookingValidator.test.js`
  - [ ] slutdatum före, **samma dag som** och dagen efter startdatum
  - [ ] datum som inte finns: `2026-02-31`
  - [ ] antal rader: 0, 1, 10 och 11
  - [ ] samma `equipmentId` två gånger stoppas
- [ ] `__tests__/parseId.test.js`: `'0'`, `'-1'`, `'abc'`, `'1.5'`, `'1'`, största tillåtna och ett över
- [ ] Skriv `STARTING_POINT_V3.md` (kort): vad som finns i v2, vad som ska testas, vad som inte ändras

**Klart när:** alla tester är gröna och du kan förklara varje gränsvärde.

---

## Etapp 2: HTTP-tester och `createApp` (29/12)

`createApp()` hämtar databaskopplingarna själv. Då kan testerna inte skicka in låtsasversioner. Det ändrar vi.

- [ ] `npm.cmd install --save-dev supertest`
- [ ] **Först skyddsnätet.** Tester som inte når databasen, i `__tests__/app.test.js`:
  - [ ] `GET /api/health` ger 200
  - [ ] `GET /api/equipment/abc` ger 400 `INVALID_ID`
  - [ ] okänd rutt ger 404 `NOT_FOUND`
  - [ ] trasig JSON ger 400, fel `Content-Type` ger 415, för stor body ger 413
- [ ] **Refaktorera:** `createApp({ pool, getReportsCollection })`. Bara `server.js` ska hämta `config/db` och `config/mongo`
- [ ] Kör testerna igen. Samma svar som före = lyckad refaktorering
- [ ] HTTP-tester med låtsasdatabas:
  - [ ] `GET /api/equipment` ger 200 och en array
  - [ ] `POST /api/equipment` ger 201 och rätt `Location`
  - [ ] `DELETE /api/equipment/:id` ger 204 och tom body
  - [ ] utrustning som inte finns ger 404
  - [ ] databasfel ger 500 `INTERNAL_ERROR` **utan** intern feltext

**Klart när:** testerna fungerar utan `.env` och utan att MySQL eller MongoDB är igång.

---

## Etapp 3: Services med mocks + TDD-cykel 1 (30/12)

Alla tre services får redan sitt repository utifrån, så en mock kan skickas in direkt.

- [ ] `__tests__/equipmentService.test.js`
  - [ ] PATCH behåller fält som inte skickades
  - [ ] uthyrd utrustning kan inte sättas till `available` (409) och inte tas bort (409)
  - [ ] okänd kategori ger 400, och `repository.create` anropas **aldrig**
- [ ] `__tests__/bookingService.test.js`
  - [ ] bokning som inte finns ger 404
  - [ ] rätt tillåtna statusar skickas till repositoryt
- [ ] `__tests__/reportService.test.js`
  - [ ] rapport för utrustning som inte finns ger 404, och inget sparas i MongoDB

### TDD-cykel 1: trasig adress ger fel felkod

**Problemet (finns i v2 idag):** `GET /api/equipment/%` ger **500**. Men det är klienten som skickat en trasig adress, så det borde vara **400**. Felet ligger i `src/middleware/errorHandler.js`, där det hamnar i sista `else`.

- [ ] **RED:** skriv testet som kräver 400. Kör, spara utskriften och committa testet
- [ ] **GREEN:** minsta möjliga ändring i `errorHandler`. Spara utskriften, committa
- [ ] **REFACTOR:** gör koden tydligare, kör alla tester, committa
- [ ] **ITERATE:** `Content-Type: application/json; charset=latin5` ger också 500 idag, borde vara 415. Nytt rött test, sedan lösning
- [ ] Skriv in allt i `TDD_LOG.md` **samma dag**

**Klart när:** Git-historiken visar testet före koden.

---

## Etapp 4: Refaktorera bokningsreglerna + TDD-cykel 2 (2/1)

`BookingRepository` blandar SQL med regler (saknad utrustning, underhåll, tillåtna statusbyten). Det är projektets största och viktigaste del, och den bästa refaktoreringen att visa upp.

- [ ] **Först skyddsnätet:** `__tests__/bookingRepository.test.js` med en låtsasanslutning
  - [ ] lyckad bokning: `commit` anropas, `rollback` inte
  - [ ] krock ger 409 `BOOKING_CONFLICT`: `rollback` anropas, `commit` inte
  - [ ] `release` anropas i **båda** fallen
  - [ ] otillåtet statusbyte ger 409
- [ ] **Refaktorera:** flytta reglerna till rena funktioner i `src/rules/bookingRules.js`. SQL och transaktion ligger kvar i repositoryt
- [ ] Kör samma tester igen, utan att ändra dem
- [ ] Enhetstester för reglerna: alla tillåtna och otillåtna statusbyten med `test.each`

### TDD-cykel 2: det riktiga felet försvinner

**Problemet (finns i v2 idag):** om `rollback()` misslyckas, till exempel för att anslutningen bröts, får man det felet i stället för det ursprungliga. Då är den verkliga orsaken borta.

- [ ] RED, GREEN, REFACTOR på samma sätt som cykel 1
- [ ] ITERATE: gäller samma sak i `changeStatus`?
- [ ] Skriv in i `TDD_LOG.md`

**Kom ihåg:** en mockad `rollback` visar att koden *anropar* den. Den bevisar inte att MySQL ångrar något. Skriv det i testplanen.

---

## Etapp 5: Kontroll och inlämning (3/1)

- [ ] Coverage: `npm.cmd test -- --coverage`. Leta efter viktiga regler som inte körs, jaga inte procent
- [ ] `mysql2` har en känd säkerhetsvarning. Kör `npm.cmd audit fix`, kör alla tester, egen commit
- [ ] **På datorn med databaserna:** hämta grenen, starta appen och gå igenom de viktigaste raderna i `MANUAL_CHECKS.md`
  - [ ] utrustning: GET, POST, PUT, PATCH, DELETE
  - [ ] boka, boka samma igen (409), byta status
  - [ ] rapporter, frontend och `/api-docs`
- [ ] `TEST_PLAN.md`: varför dessa tester, vad som är mockat, vad som **inte** testas
- [ ] `TDD_LOG.md`: läs igenom, stämmer allt med Git-historiken?
- [ ] `README.md`: hur man kör testerna, vad som är unit, HTTP och mock, och en rad om AI-hjälp som i v2
- [ ] Slå ihop till `main`, tagga `v3`, pusha
- [ ] ZIP utan `node_modules`, `.env` och `coverage/`. Packa upp i en ny mapp och kör `npm.cmd ci` och `npm.cmd test`

---

## React (separat, inte i ZIP:en)

- [ ] Skriv din egen övning i ShopKeeper: testet först
- [ ] Spara den röda och den gröna utskriften
- [ ] Pusha den så att du kommer åt den på redovisningen
- [ ] Du kan förklara `render`, `screen.getByRole` och varför jsdom behövs

---

## Muntligt (20 min)

| Del | Visa |
|---|---|
| Utgångspunkt | v2 och vad som ändrats inuti |
| Miljö | Kör alla tester live, förklara unit och HTTP |
| Ett viktigt test | Bokningskrocken, eller datumgränsen |
| TDD | Cykel 1 i Git: rött, grönt, refaktorering |
| Mocks | `BookingService`, och vad mocken inte bevisar |
| Refaktorering | `bookingRules.js`, före och efter |
| React | Din egen övning |
| Reflektion | För- och nackdel med TDD, Jest mot Mocha och Chai |

- [ ] Genomgång 1
- [ ] Genomgång 2
- [ ] Genomgång 3
- [ ] Genomgång 4
- [ ] Genomgång 5
- [ ] Genomgång 6

---

## Medvetna val: det här görs inte

- Inga nya rutter, ingen ändrad databas och ingen React i NordicRent.
- Inte ett test för varje rutt. Urvalet motiveras i `TEST_PLAN.md`.
- Inga automatiska tester mot riktig MySQL. Det är frivilligt i uppgiften, och de manuella testerna finns i `DATABASE_TESTS_V2.md`.

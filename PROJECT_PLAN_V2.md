# NordicRent API v2 — Projektplan

**Kurs:** API Development & REST API (20 YH-p) · **Inlämning:** ZIP, datum meddelas av läraren · **Redovisning:** meddelas av läraren · **Mål:** VG

> Skapad 2026-11-27. Bygger vidare på MySQL-kursens projekt (se `PROJECT_PLAN.md`, inlämnad 2026-11-19). Uppgiften ligger i `~/Documents/NordicRent_API_v2.zip`.
>
> Planen fylls i tillsammans, steg för steg. **2026-11-27:** alla 8 beslut tagna, roadmap klar.

---

## Kvar att göra

**Nu: steg 10, inlämning (ZIP)** (se [Lämna in](#lämna-in)). Steg 9 klart 2026-12-13: alla requests körda manuellt i Postman, resultaten i `MANUAL_CHECKS.md`, egen collection + environment exporterade till `postman/`. DB2-04 körd 2026-12-13: hittade en dubbelbokning, fixad med `FOR SHARE`. Steg 8 klart 2026-12-06: alla 15 rutter dokumenterade i `docs/openapi.yaml`, Swagger UI på `/api-docs`. Steg 7 klart 2026-12-06: lärarens frontend serveras från `public/` och fungerar mot API:et. Steg 6 klart 2026-12-06: **alla 15 rutter går genom router → (service) → repository**. Steg 5 klart 2026-12-04, steg 3 och 4 klara 2026-12-01.

- [x] Tagga v1: `git tag -a v1-mysql -m "..."` + `git push origin v1-mysql`
- [x] Port 3000 i `.env`, `.env.example` och fallbacken i `src/server.js`
- [x] `package.json`: `"start": "node src/server.js"`, `main` → `src/server.js`
- [x] Steg 1: hjälpfunktionerna (ApiError, parseId, requireJsonBody, asyncRoute, notFound + errorHandler med MySQL-grenar), testade 2026-11-27
- [x] GRANTs i `setup.sql`: `UPDATE` på `bookings`, `SELECT (customer_id)` på `customers` (beslut 6), utökat till `SELECT (customer_id, deleted_at)` 2026-12-04
- [x] Steg 2: `src/app.js` (`createApp`, `express.json({ limit: '16kb' })`, `notFound` + `errorHandler` sist) och `src/server.js` (bara start + databaskoll). Testat 2026-11-27: gamla GET-rutter 200, okänd rutt 404, trasig JSON 400, 20 kB body 413
- [x] Postman (2026-11-28): lärarens collection + environment kopierade till `postman/` och importerade, `NordicRent Local` aktiv, `missingId` = `999999` (se nedan). GET health → 200.
- [x] Seed (2026-11-28): 9 kategorier, 10 nya exemplar (13–22). Motivering till "ingen quantity" i README, modell/exemplar-idén under [Förbättringsförslag](#förbättringsförslag-efter-v2).
- [x] 3.1 (2026-11-28): `GET /api/equipment` genom router → service → repository → `toApiEquipment`. Testat: 200, 21 artiklar (retired borta), bara `available`/`unavailable`, `dailyRate` som tal. Committat.
- [x] Ta bort den bortkommenterade gamla GET-rutten i `app.js` (2026-11-29)
- [x] 3.2–3.5 (2026-11-29): `GET /:id`, `POST`, `PUT`, `PATCH`, `DELETE` genom routern. Alla testade i Postman (02, 05 + egna requests). Committat.
- [x] Postman-collectionen (2026-11-29): lärarens `"Camping"`/`"Malmö"` bytta mot `"2-person tent"`/`"NordicRent Centrum, Umeå"` i 6 bodies, plus 3 egna requests i 05 (retired id 12 → 404, rented id 4 → 409 / 200). Omimporterad med Replace.
- [x] 3.6 (2026-12-01): filter (`status`, `category`, `depot`) + `sort` (`name`, `dailyRate`, `-dailyRate`) på `GET /api/equipment`. Testat i Postman: lärarens `?status=available&sort=dailyRate` 200, `?sort=DROP_TABLE` 400, `?status=broken` 400, `unavailable` (id 4, 8, 10, 11), category, depot, category + depot, okänd kategori → `200 []`.
- [x] 3.7 (2026-12-01): gamla `app.post`/`app.put`/`app.delete` för `/api/equipment` och `validEquipment`-importen borttagna ur `app.js`. `dbFailure` ligger kvar, den används av `POST /api/bookings` tills steg 5. Testat: GET-rutterna 200, POST create equipment 201, okänd rutt 404.
- [x] Steg 4 (2026-12-01): `GET /api/categories` + `GET /api/depots` via `LookupRepository` och `lookup.routes.js`, ingen service (se [Struktur och OOP](#struktur-och-oop-route--service--repository)). Testat i Postman (01): 200, 9 kategorier, 3 depåer, health 200.
- [x] Steg 5 (2026-12-04): alla fyra bokningsrutterna genom router → service → repository, se [Steg 5 i delsteg](#steg-5-i-delsteg). Testat med curl och Postman (03, 06). DB2-01, DB2-02 och DB2-03 körda och ifyllda i `DATABASE_TESTS_V2.md`.
- [x] Steg 6 (2026-12-06): båda rapportrutterna genom router → service → repository, `validation.js` borttagen, se [Steg 6 i delsteg](#steg-6-i-delsteg). Testat med curl och Postman (04: POST 201, GET visar rapporten).
- [x] Lärarens `04 POST report` gav 400 fram till steg 6 (v1-`validReport` krävde `checklist` som objekt). Fungerar sedan 6.4: 201.
- [x] DB2-04 (2026-12-13): två terminaler. **Första körningen: dubbelbokning** (bokning 18 + 19, artikel 2, samma datum). Orsak: `REPEATABLE READ` – ögonblicksbilden togs vid kundkollen, så överlappskollen (vanlig SELECT) såg inte bokningen som committades medan vi väntade på `FOR UPDATE`. **Fix:** `FOR SHARE` sist i överlappskollen (låsande läsning = senaste committade raderna; `FOR UPDATE` går inte, kräver UPDATE på `booking_lines` → 1142). Andra körningen: `409 BOOKING_CONFLICT`, en bokning. Dokumenterat i `DATABASE_TESTS_V2.md`, README (Transaction design) och `STARTING_POINT.md`. Bieffekt: väntar en request > 50 s på ett lås blir det 500 (`ER_LOCK_WAIT_TIMEOUT`), inget sparas.
- [x] README (2026-12-07): skriv in de egna bokningskraven som avviker från lärarens text (minst ett dygn, `quantity` = 1, anonymiserad kund → 400), se beslut 4–6. Görs i steg 10.
- [x] Steg 7 (2026-12-06): frontend i `public/` med `express.static`, kategori och depå som dropdowns, se [Frontend](#frontend). Testat i webbläsaren med DevTools → Network.
- [x] Steg 8 (2026-12-06): OpenAPI + Swagger UI, se [OpenAPI och Swagger UI](#openapi-och-swagger-ui).
- [x] Testdatan återställd 2026-12-06 kväll (`setup.sql` + `seed.sql`): 21 aktiva artiklar (1–22 utom retired 12), 16 bokningar. Rapporterna i MongoDB påverkas inte (4 st: 3 från v1 + 1 från Postman på artikel 1).
- [x] README (2026-12-07): nämn ändringen i lärarens frontend (dropdowns för kategori och depå från rutt 8–9, `// NordicRent change:` i `public/app.js`) och att designen inte är min. Görs i steg 10.
- [x] README (2026-12-07): de egna rapportkraven (beslut 9–10): POST 404 för saknad/retired artikel men GET utan MySQL-koll, `checklist` 1–20 punkter à max 100 tecken, `notes` max 1000, v1-adaptern i `toApiReport`. Görs i steg 10.
- [x] Postman: `DELETE rented equipment -> 409` (id 4) och `GET invalid id -> 400` (4294967295) finns med i exporten (2026-12-13).
- [x] `STARTING_POINT.md` (2026-12-13): v1 (tagg `v1-mysql`) mot v2, alla 15 rutter, åtgärdade svagheter.
- [x] Steg 9 (2026-12-13): `MANUAL_CHECKS.md` – mapp 01–06 + Swagger. Riktig 409 = överlappande bokning medan en `confirmed` bokning finns. 06 duplicate equipment ger 201 med flit (en rad per fysiskt exemplar, inget unikt namn).

### Steg 3 i delsteg

| # | Vad | Klart |
|---|---|---|
| 3.1 | `toApiEquipment` + `EquipmentService.list()` + `equipment.routes.js` (`createEquipmentRouter(service)`) + koppling i `app.js` | ✅ |
| 3.2 | `GET /api/equipment/:id`: `parseId` i routen, `get(id)` i servicen (404), `findById` i repositoryt | ✅ |
| 3.3 | `validateEquipmentBody` + `POST` (namn → id i servicen, `CURRENT_DATE`, 201 + `Location`) | ✅ |
| 3.4 | `PUT` + `PATCH` (`partial`, rented-regler, 409) | ✅ |
| 3.5 | `DELETE` (soft delete, 204, 409 om rented) | ✅ |
| 3.6 | Filter (`status`, `category`, `depot`) + `sort` med vitlista | ✅ |
| 3.7 | Ta bort de gamla utrustningsrutterna ur `app.js` (`dbFailure` kvar till steg 5) | ✅ |

**Hur lagren hänger ihop (3.1):**
```
app.js:  pool → new EquipmentRepository(pool) → new EquipmentService(repo) → createEquipmentRouter(service)
         app.use('/api/equipment', router)   (före notFound + errorHandler)
```
- Repositoryt: bara SQL, returnerar rader som de ser ut i databasen.
- Servicen: regler + `rows.map(toApiEquipment)`. Importerar **inte** repositoryt, får det via `constructor` (dependency injection).
- Routern: HTTP (`req`, `res`, statuskod). `asyncRoute` skickar fel till `errorHandler`, så ingen `try/catch`.
- `toApiEquipment(row)`: en rad in, ett API-objekt ut. Översätter namn, `Number()` på priset (`DECIMAL` kommer som text från `mysql2`), status `available` → `available`, allt annat → `unavailable`.
- CampusTalks hade ingen Router och ingen injection (`store.js` importerade `pool` själv och hade både SQL och regler).

**Så blev 3.2–3.5 (2026-11-29):**

| Rutt | Router | Service | Repository | Svar |
|---|---|---|---|---|
| `GET /:id` | `parseId` | `get(id)` | `findById` (samma SELECT + JOIN som `findAll`, returnerar `rows[0] \|\| null`) | 200 / 400 / 404 |
| `POST /` | `requireJsonBody`, `validateEquipmentBody(body)` | `create(input)` | `create(data)` med `CURRENT_DATE` | 201 + `Location` / 400 / 415 |
| `PUT /:id` | `parseId`, `requireJsonBody`, `validateEquipmentBody(body)` | `update(id, input)` | `update(id, data)` (utan `purchase_date`) | 200 / 400 / 404 / 409 |
| `PATCH /:id` | samma, men `{ partial: true }` | `update(id, input)` | samma | 200 / 400 / 404 / 409 |
| `DELETE /:id` | `parseId` | `retire(id)` | `retire(id)` (soft delete) | 204 / 404 / 409 |

- **Väg A för `findById`:** den returnerar en rad eller `null`, och den gamla rapportrutten använder `if (!row)` + `Number(...)`. Variabelnamnet är `row`.
- **Validatorn** (`src/validators/equipmentValidator.js`): kontrollerar bara formatet (objekt, okända fält, saknade fält, textlängder från `setup.sql`, `dailyRate` > 0 med högst två decimaler och högst 99999.99, status). `partial: false` = POST/PUT (alla fem fälten), `partial: true` = PATCH (minst ett). Returnerar ett nytt `clean`-objekt.
- **Namn → id ligger i servicen** (`resolveIds`, används av både `create` och `update`), eftersom bara servicen har tillgång till databasen via repositoryt. Okänt namn → 400 `INVALID_CATEGORY` / `INVALID_DEPOT`.
- **`update` för både PUT och PATCH:** hämta raden, fyll i det som saknas med `??`, statusreglerna, `resolveIds`, spara, `affectedRows === 0` → 404, returnera `get(id)`.
- **Statusreglerna** (beslut 1): `toDbStatus` (`unavailable` → `maintenance`). Uthyrd + `available` → 409 `EQUIPMENT_RENTED`. Uthyrd + `unavailable` → `rented` behålls. Ingen status i PATCH → behålls. DELETE på uthyrd → 409. Testat med 409 → 200 → 409 på id 4.
- **De gamla `app.post`/`app.put`/`app.delete` i `app.js`** nås inte längre (routern är monterad före dem) och fungerar inte heller med de nya repository-metoderna. De tas bort i 3.7.

**Så blev 3.6 (2026-12-01):**

| Lager | Fil | Vad |
|---|---|---|
| Validator | `equipmentValidator.js` | `validateEquipmentQuery(query)`: `sort` mot `SORT_KEYS`, `status` mot `API_STATUSES`, `category`/`depot` via `validText` (trimmas). Bara skickade parametrar hamnar i `clean`. Exporten är nu `{ validateEquipmentBody, validateEquipmentQuery }`. |
| Router | `equipment.routes.js` | `service.list(validateEquipmentQuery(req.query))` |
| Service | `equipmentService.js` | `list(filters)` skickar vidare till `findAll(filters)` |
| Repository | `equipmentRepository.js` | `findAll(filters = {})`: `where`-lista som alltid börjar med `e.status <> 'retired'`, `params` för `?`, `ORDER BY` från vitlistan `orderBy` (med `default` = stad, pris) |

- **Varför vitlista för `sort`:** `?` fungerar bara för värden, inte för kolumnnamn eller `DESC`. Och att klistra in användarens text i SQL = SQL injection. Användaren väljer bara en nyckel, SQL-texten skriver vi själva.
- **`status=unavailable`** = `e.status IN ('rented', 'maintenance')`. `toDbStatus` går inte att använda här, den ger bara `maintenance` och då hade uthyrda (id 4) försvunnit.
- **`depot`** jämförs mot samma `CONCAT(d.name, ', ', d.city)` som i SELECT, så samma text som i svaret fungerar som filter.
- **Okänd kategori/depå** ger `200 []`, inte 404 eller 400: listan är giltig, bara tom.
- **`Åsnes` sorteras som `A`**: MySQL:s collation `utf8mb4_0900_ai_ci` är accent-okänslig. Kan nämnas i README.
- **Felet på vägen:** depot-blocket hade bara `params.push` och saknade `where.push`, så filtret ignorerades (test med category + depot gav även Göteborg).

### Steg 5 i delsteg

| # | Vad | Klart |
|---|---|---|
| 5.1 | `GET /api/bookings` + `GET /:id`: `BookingRepository` (`findAll`, `findById`), `toApiBooking`, `BookingService` (`list`, `get` med 404), `booking.routes.js`, koppling i `app.js` | ✅ |
| 5.2 | `validateBookingBody` i `src/validators/bookingValidator.js` (riktigt datum, items-regler, inga dubbletter) | ✅ |
| 5.3 | `POST /api/bookings` som transaktion i `BookingRepository.create`, 201 + `Location` | ✅ |
| 5.4 | `PATCH /api/bookings/:id/status` (beslut 8), artiklarnas status i samma transaktion | ✅ |
| 5.5 | Gamla `app.post('/api/bookings')`, `dbFailure`, `validEquipment`, `validBooking` och `validDate` borttagna | ✅ |

**Så blev steg 5 (2026-12-04):**

| Rutt | Router | Service | Repository | Svar |
|---|---|---|---|---|
| `GET /` | – | `list()` | `findAll()` | 200 |
| `GET /:id` | `parseId` | `get(id)` | `findById(id)` → `{ booking, lines }` eller `null` | 200 / 400 / 404 |
| `POST /` | `requireJsonBody`, `validateBookingBody` | `create(input)` → `get(newId)` | `create(...)`: transaktion | 201 + `Location` / 400 / 409 / 415 |
| `PATCH /:id/status` | `parseId`, `requireJsonBody`, `validateBookingStatusBody` | `changeStatus(id, status)` med `ALLOWED_FROM` | `changeStatus(...)`: transaktion | 200 / 400 / 404 / 409 / 415 |

- **Två SELECT i stället för JOIN** i `findById`/`findAll`: först bokningen, sedan raderna. En JOIN hade gett en rad per artikel med bokningen upprepad. `findAll` parar ihop dem i JS med `filter` på `booking_id`. Båda returnerar `{ booking, lines }`, så `toApiBooking` fungerar för båda.
- **`DATE_FORMAT(..., '%Y-%m-%d')`** i SQL: `mysql2` gör annars om `DATE` till ett JS-`Date`, som kan förskjutas ett dygn av tidszonen.
- **`toApiBooking`:** `snake_case` → `camelCase`, `quantity: 1` som konstant (beslut 4). Bokningens fyra statusar är samma i databasen och i API:et, så ingen mappning.
- **`validateBookingBody`** returnerar `{ customerId, startDate, endDate, equipmentIds }`. `Number.isInteger` (så `"3"` som text → 400, strängare än v1:s `positiveId`). **`validDate` fixad:** `new Date('2026-02-31T00:00:00Z')` rullar över till 3 mars, och `toISOString().slice(0, 10)` blir då inte samma text → 400. Felmeddelanden med index, t.ex. `items[1].equipmentId`.
- **`create` i repositoryt**, i ordning: (1) kunden finns och är inte anonymiserad → annars 400 `INVALID_CUSTOMER`, (2) `SELECT … FOR UPDATE` på artiklarna (låser dem mot samtidiga bokningar), saknas/retired → 400 `INVALID_EQUIPMENT`, maintenance → 409 `EQUIPMENT_UNAVAILABLE`, (3) överlappskollen från v1 för alla artiklar med `IN` → 409 `BOOKING_CONFLICT`, (4) INSERT bokning, (5) INSERT rader med prissnapshot. `catch` → `rollback()` + `throw`, `finally` → `release()`.
- **`ApiError` kastas i repositoryt** (inte `res`): konfliktkollen måste ligga inne i transaktionen, annars kan någon hinna boka emellan. Alla fel, våra egna och MySQL:s, hamnar i samma `catch` → en enda `rollback()` (i v1 fanns tre).
- **`${marks}`** = `'?, ?, ?'`, ett frågetecken per artikel. Bara frågetecken klistras in i SQL-texten, värdena går som parametrar.
- **`changeStatus`:** `ALLOWED_FROM` (regeln) ligger i servicen, men kollen görs i repositoryt på en låst rad (`SELECT status … FOR UPDATE`), så två PATCH samtidigt inte båda går igenom. `active`: artiklarna låses med `FOR UPDATE OF e`, alla måste vara `available` → `rented`. `returned`: `rented` → `available` (`WHERE status = 'rented'`, så en artikel som satts i maintenance under tiden inte ändras).
- **Testat:** POST 201, dubbelbokning 409, buffertdag 409/201, maintenance 409, okänd kund/artikel 400, anonymiserad kund 400, `text/plain` 415, rollback (artikel 3 + 5 där 5 krockar → 19 bokningar före och efter). PATCH: se DB2-03.
- **Fel på vägen:** glömt `module.exports` i `booking.routes.js`; `findAll`/`list`/`router.get('/')` inte sparade (404 `NOT_FOUND` = rutten saknas, inte bokningen); servern inte omstartad efter ändring (kund 8 fick 201); importen dubblerad (`Identifier has already been declared`) och exporten av `validateBookingStatusBody` saknades; `FOR UPDATE` i JOIN gav `ERROR 1142` för `booking_lines` → `FOR UPDATE OF e` (se DB2-03).

### Steg 6 i delsteg

| # | Vad | Klart |
|---|---|---|
| 6.1 | `validateReportBody` i `src/validators/reportValidator.js` (`checklist` som lista med strängar) | ✅ |
| 6.2 | `ReportRepository` (`create`, `findByEquipmentId`) + `toApiReport` (`_id` → `id`, adapter för v1-rapporter) | ✅ |
| 6.3 | `ReportService` med två repositories (artikelkoll i MySQL före sparning i MongoDB) | ✅ |
| 6.4 | `report.routes.js`, koppling i `app.js`, gamla rapportrutterna borttagna | ✅ |
| 6.5 | `src/validation.js` borttagen (ingen fil använde den längre) | ✅ |

**Så blev steg 6 (2026-12-06):**

| Rutt | Router | Service | Repository | Svar |
|---|---|---|---|---|
| `POST /api/reports` | `requireJsonBody`, `validateReportBody` | `create(input)`: `equipmentRepository.findById` → 404, sedan `reportRepository.create` → `toApiReport` | `insertOne` + `createdAt` | 201 + objekt / 400 / 404 / 415 |
| `GET /api/reports/equipment/:id` | `parseId` | `listForEquipment(id)` → `map(toApiReport)` | `find({ equipmentId }).sort({ createdAt: -1 })` | 200 (även `[]`) / 400 |

- **`validateReportBody`:** samma mönster som bokningarna (okända och saknade fält → 400). `equipmentId` måste vara ett heltal (`"7"` → 400, v1:s `positiveId` släppte igenom text). `notes` trimmad, 1–1000 tecken. `checklist` = lista med 1–20 strängar, varje sträng 1–100 tecken efter `trim()` (längden kollas före `every`, eftersom `every` på `[]` alltid är `true`). `damageFlag` måste vara `true`/`false`. Returnerar rensad data, servicen får aldrig `req.body`.
- **`ReportRepository` får funktionen `reportsCollection`, inte samlingen:** `createApp()` körs i `server.js` innan `connectMongo()`, så samlingen finns inte än när repositoryt skapas. Funktionen anropas först när en request kommer. `create` lägger till `createdAt` (klienten kan inte skicka den, samma tanke som `DEFAULT` i MySQL) och returnerar `{ _id, ...document }`, eftersom `insertOne` bara ger tillbaka id:t.
- **`toApiReport`:** `_id` (ObjectId) → `id` (sträng). **Adapter:** de 3 gamla v1-rapporterna har `checklist` som objekt (`{ hull: true, skirt: false }`), de visas som `["hull: ok", "skirt: not ok"]`. Uppgiften (01, rad 35): bygg inte om databasen, gör en adapter i koden.
- **`ReportService` får två repositories via DI:** `new ReportService(reportRepository, equipmentRepository)`, med **samma** `equipmentRepository`-instans som utrustningsroutern (ett repository har inget eget tillstånd, bara poolen). Den enda regeln som binder ihop MySQL och MongoDB, därför en service (till skillnad från kategorier/depåer).
- **Ingen `Location` vid POST:** det finns ingen `GET /api/reports/:id` att peka på. Kontraktet säger "201 + objekt".
- **Testat:** curl: GET 1/5 (nyast först), 12 retired + 999 → `200 []`, `abc`/`0` → 400, v1-checklist → 400, saknade fält → 400, `equipmentId` som text → 400, artikel 999/12 → 404, `text/plain` → 415, trasig JSON → 400. Antal dokument före/efter 404-försöken: 3/3 (inget sparat). Postman 04: POST 201 (artikel 1, via `{{equipmentId}}`), GET visar rapporten överst.
- **Fel på vägen:** `reportValidator.js` hamnade först i `repositories/` → flyttad till `validators/`.

---

## Utgångsläge (från v1)

_Underlag till `STARTING_POINT.md`._

---

## Beslut (API-kontraktet mot min databas)

| # | Fråga | Beslut | Varför |
|---|---|---|---|
| 1 | Status: `available/rented/maintenance/retired` i databasen ↔ `available/unavailable` i API:et (åt båda hållen) | **Ut (DB → API):** `available` → `available`; `rented`, `maintenance`, `retired` → `unavailable`. Alla fyra värden finns kvar i databasen. **In (API → DB):** `rented` sätts bara av bokningarna, aldrig av klienten. Klientens `available` → `available`, `unavailable` → `maintenance`. **Om artikeln är `rented`:** `unavailable` → statusen behålls som `rented` (övriga fält uppdateras); `available` → `409` (t.ex. `EQUIPMENT_RENTED`). DELETE på en uthyrd artikel → också `409` (i v1 blev det 404). Reglerna ligger i servicen. **Retired:** syns aldrig. Alla läsfrågor har `status <> 'retired'`, så retired kommer inte med i listan och `GET /:id` ger 404. | Frontenden och kontraktet känner bara till två värden; databasen behöver fyra för bokningslogiken. Uppgiften: en retired resurs får inte återkomma i den aktiva listan. Frontenden skickar alltid status vid PUT, så en ändring av bara priset får inte göra en uthyrd artikel till `maintenance`. Bara en bokning (retur) får avsluta `rented`. |
| 2 | `purchase_date` är `NOT NULL` men finns inte i kontraktet | POST: dagens datum (`CURRENT_DATE` i INSERT). PUT/PATCH ändrar det aldrig. Visas inte i API:et. | En artikel som läggs in i systemet köps in ungefär då. Kontraktet har bara fem redigerbara fält, så klienten kan inte skicka det. |
| 3 | Kategori och depå skickas som namn: vad händer om namnet inte finns? | Validatorn kollar formatet. Servicen frågar repositoryt om namnet finns, annars `400` (t.ex. `INVALID_CATEGORY` / `INVALID_DEPOT`). **Depå i API:et (2026-11-28):** `"NordicRent Centrum, Umeå"` = `CONCAT(d.name, ', ', d.city) AS depot_name_city`. Uppslagningen i 3.3 måste använda samma ordning (`WHERE CONCAT(name, ', ', city) = ?`). | 400 = klienten skickade felaktig data i body. 404 gäller resursen i URL:en. Samma mönster som `INVALID_ROOM` i CampusTalks. Bara staden räcker inte: en stad kan ha flera depåer. Kombinationen namn + stad är `UNIQUE` (`uq_depot_location`). |
| 3b | `missingId` i Postman | `999999` i stället för lärarens `4294967295`. | Min `parseId` har gränsen 2147483647 (signed `INT`, som id-kolumnerna i `setup.sql`), så 4294967295 ger `400 INVALID_ID`, inte 404. Läraren skriver att `missingId` ska anpassas så att det saknas i den egna databasen. 4294967295 → 400 testas som eget gränsfall i `MANUAL_CHECKS.md`. |
| 4 | `quantity` i bokningsrader | `quantity` måste vara `1`, annars `400`. **Avviker från lärarens text** ("positive quantities") → skrivs i README som eget krav. | Varje rad i `equipment` är ett fysiskt exemplar med unikt id (t.ex. två Prijon Kodiak = id 1 och 3). Fler exemplar = fler items. `UNIQUE (booking_id, equipment_id)` stoppar samma exemplar två gånger. |
| 5 | Datum: får `startDate` vara samma dag som `endDate`? | Behåller regeln från v1: `endDate` måste vara efter `startDate` (minst ett dygn). **Avviker från lärarens hjälpfil** (`03_HJALPFUNKTIONER`: "start före eller samma dag som slut"). Läraren skriver "Dokumentera vilka extra krav du väljer" → skrivs i README. | Hyra per dygn, `daily_price` och `DATE`-kolumner. Uppgiften säger: återanvänd dina verkliga bokningsregler. |
| 6 | GRANTs för de nya rutterna | **Räcker redan:** `categories`/`depots` SELECT (rutt 8–9), `bookings`/`booking_lines` SELECT (rutt 10–11). **Nytt:** `UPDATE` på `bookings` (rutt 13). **`customers`:** `GRANT SELECT (customer_id, deleted_at)`, bara de två kolumnerna, så API:et kan kolla att kunden finns och inte är anonymiserad men aldrig läsa personuppgifter. **Ändrat 2026-12-04:** först bara `customer_id`, men då kunde den anonymiserade kunden 8 få en ny bokning (201). Nu `WHERE customer_id = ? AND deleted_at IS NULL` → 400. `deleted_at` är ingen personuppgift, bara en tidsstämpel (DB2-02). DELETE behövs fortfarande inte (soft delete = UPDATE). | Minsta möjliga rättigheter: bara det rutterna faktiskt gör. Kolumn-grant skyddar personuppgifterna i `customers` (samma tanke som i v1, där app-användaren inte fick något där). |
| 7 | Port: 3007 → 3000 | `3000`. Ändras i `.env`, `.env.example` och fallbacken i serverfilen. | Postman-filerna och uppgiftens exempel använder 3000, så läraren kan köra direkt. Kontrollerat 2026-11-27: inget annat lyssnar på 3000. CampusTalks ligger på 3100 via sin `.env`. |
| 8 | Tillåtna statusbyten för bokningar (`PATCH /api/bookings/:id/status`) | Bara tre byten: `confirmed` → `active` (kunden hämtar ut), `confirmed` → `cancelled` (avbokning), `active` → `returned` (återlämning). Allt annat → `409`. Okänt statusvärde (t.ex. `"banana"`) → `400`. Artikeln ändras i **samma transaktion**: `active` → bokningens artiklar blir `rented`, `returned` → `available`. | Följer verkligheten: man kan inte lämna tillbaka något som aldrig hämtats ut. `returned` och `cancelled` är slutlägen. Om en avbokad bokning kunde bli aktiv igen skulle överlappskollen (`IN ('confirmed','active')`) ha missat den under tiden → risk för dubbelbokning. 409 = förfrågan krockar med bokningens nuvarande läge. |
| 9 | Rapporter: 404 för saknad artikel? (uppgiften: "om ditt API väljer den regeln") | **POST:** `404 EQUIPMENT_NOT_FOUND` om artikeln saknas eller är `retired` (`equipmentRepository.findById`), inget sparas i MongoDB. **GET:** ingen MySQL-koll, svarar alltid `200` (tom lista om inga rapporter). | Man ska inte kunna skriva en rapport om något som inte finns i lagret. Men en avvecklad artikels skadehistorik ska gå att läsa, samma tanke som soft delete. Med `findById` i GET skulle retired-artiklar ge 404. |
| 10 | `checklist`: v1 sparade ett objekt (`{ hull: true }`), kontraktet vill ha en lista med strängar | **Nya rapporter:** bara lista med strängar (1–20 punkter, max 100 tecken per punkt, egna gränser). **Gamla rapporter:** ligger kvar som de är i MongoDB, `toApiReport` gör om dem vid läsning (`"hull: ok"`). | Uppgiften: bygg inte om databasen för att passa ett exempel, gör en adapter. Gränserna skyddar mot jättelistor, samma tanke som max 10 artiklar per bokning. |

---

## Roadmap

| Steg | Vad | Innehåll | Klart |
|---:|---|---|---|
| 0 | Förberedelse | Tagga v1 (`v1-mysql`), port 3000 (`.env`, `.env.example`, fallback), `"start"`-script och rätt `main` i `package.json` | ✅ |
| 1 | Hjälpfunktioner | `ApiError`, `parseId`, `requireJsonBody`, `asyncRoute`, `errorHandler` (404-fallback, 400 trasig JSON, 413, 500) i `src/utils/` och `src/middleware/`. Mönster: `~/api-kurs/2026-11-23/src/http.js` | ✅ |
| 2 | Dela upp `server.js` | `app.js` (`createApp`, `express.json({limit:'16kb'})`, felhanterare sist) + `server.js` (start, databaskoll). Gamla rutter ska fortfarande fungera efteråt | ✅ |
| 3 | Utrustning (rutt 2–7) | `validateEquipmentBody` (`partial`), `toApiEquipment` + statusmappning, `EquipmentService` (namn → id, rented-regler, 409), `equipment.routes.js`, filter/sortering med vitlista | ✅ |
| 4 | Kategorier och depåer (rutt 8–9) | Repository + routes | ✅ |
| 5 | Bokningar (rutt 10–13) | GRANTs i `setup.sql`, `validateBookingBody` (fixa `validDate`), transaktionen till `BookingRepository`, `BookingService` med statusbyten, `FOR UPDATE` | ✅ |
| 6 | Rapporter (rutt 14–15) | `validateReportBody` (`checklist` som array av strängar), `_id` → `id`, `ReportRepository` + `ReportService`, `validation.js` borttagen | ✅ |
| 7 | Frontend | Kopiera `public/`, `express.static` före 404-fallback, testa lista/skapa/redigera/ta bort, DevTools → Network. Extra: kategori och depå som dropdowns | ✅ |
| 8 | OpenAPI + Swagger UI | `docs/openapi.yaml` (alla 15 rutter, schemas), `swagger-ui-express` + `yamljs` på `/api-docs` | ✅ |
| 9 | Postman + `MANUAL_CHECKS.md` | Importera, kör manuellt, anteckna faktiska svar, exportera egen collection + environment till `postman/` | ✅ |
| 10 | Dokument + inlämning | `README.md` (inkl. arkitektur), `STARTING_POINT.md`, `.env.example`, ZIP utan `node_modules`/`.env` | ☐ |

`validate*Body` och `toApiEquipment` ligger i steg 3/5/6 eftersom de beror på besluten per resurs; de generella hjälpfunktionerna i steg 1 fungerar likadant överallt.

---

## De 15 rutterna

| Nr | Metod | Endpoint | Fanns i v1? | Status |
|---:|---|---|---|---|
| 1 | GET | `/api/health` | Ja | ✅ Klar (steg 2, direkt i `app.js`) |
| 2 | GET | `/api/equipment` | Ja (utan filter/sortering) | ✅ Klar (steg 3) |
| 3 | GET | `/api/equipment/:id` | Nej | ✅ Klar (steg 3) |
| 4 | POST | `/api/equipment` | Ja | ✅ Klar (steg 3) |
| 5 | PUT | `/api/equipment/:id` | Ja | ✅ Klar (steg 3) |
| 6 | PATCH | `/api/equipment/:id` | Nej | ✅ Klar (steg 3) |
| 7 | DELETE | `/api/equipment/:id` | Ja (soft delete, svarar 200) | ✅ Klar (steg 3, svarar nu 204) |
| 8 | GET | `/api/categories` | Nej | ✅ Klar (steg 4) |
| 9 | GET | `/api/depots` | Nej | ✅ Klar (steg 4) |
| 10 | GET | `/api/bookings` | Nej | ✅ Klar (steg 5) |
| 11 | GET | `/api/bookings/:id` | Nej | ✅ Klar (steg 5) |
| 12 | POST | `/api/bookings` | Ja (transaktion) | ✅ Klar (steg 5) |
| 13 | PATCH | `/api/bookings/:id/status` | Nej | ✅ Klar (steg 5) |
| 14 | POST | `/api/reports` | Ja | ✅ Klar (steg 6) |
| 15 | GET | `/api/reports/equipment/:id` | Ja | ✅ Klar (steg 6) |

---

## Struktur och OOP (Route → Service → Repository)

**Kategorier och depåer: ingen service (val A, 2026-12-01)**

| Fil | Vad |
|---|---|
| `src/repositories/lookupRepository.js` | Klassen `LookupRepository`, `constructor(pool)`. `findCategories()`: `SELECT category_id AS id, name … ORDER BY id`. `findDepots()`: `SELECT depot_id AS id, CONCAT(name, ', ', city) AS name … ORDER BY id`. |
| `src/routes/lookup.routes.js` | `createCategoryRouter(lookup)` + `createDepotRouter(lookup)`, bara `GET /`. Exporteras som `{ createCategoryRouter, createDepotRouter }`. |
| `src/app.js` | `const lookupRepository = new LookupRepository(pool);` och samma objekt till båda routrarna. |

- **Varför ingen `LookupService`:** servicen är till för affärsregler (uppgiften rad 113). Kategorier och depåer är bara läsning utan regler, så en service hade bara skickat vidare anropet. Uppgiften säger "gör det bara när ansvaren blir tydligare" (rad 108) och "fler klasser … ger inte automatiskt VG" (rad 192). Motiveringen står i README under *Object-oriented design* och ska kunna sägas muntligt.
- **Mappningen görs i SQL med `AS`**, som uppgiften säger ("mappar du den i repository", rad 70). Ingen `toApi…`-funktion behövs.
- **Depånamnet = `"NordicRent Centrum, Umeå"`**, samma text som i utrustningslistan och i `?depot=`-filtret, så klienten kan ta ett namn härifrån och filtrera direkt.
- **Fel på vägen:** `d.name` utan alias `d` (`ER_BAD_FIELD_ERROR`), glömt `return router;`, och `app.use('/api/categories'), createCategoryRouter();` (fel parentes + inget argument). Klass (`LookupRepository`) vs objekt (`lookupRepository`): routern ska ha objektet.

---

**Rapporter: service med två repositories (2026-12-06)**

| Fil | Vad |
|---|---|
| `src/repositories/reportRepository.js` | Klassen `ReportRepository`, `constructor(getCollection)`. `create(report)`, `findByEquipmentId(equipmentId)`. Bara MongoDB-anrop. |
| `src/services/reportService.js` | Klassen `ReportService`, `constructor(reportRepository, equipmentRepository)`. `create(input)` (artikelkoll → 404 → spara), `listForEquipment(id)`. |
| `src/routes/report.routes.js` | `createReportRouter(service)`: `POST /` och `GET /equipment/:id`. |
| `src/app.js` | `new ReportRepository(reportsCollection)` (funktionen, utan parentes) och `new ReportService(reportRepository, equipmentRepository)` med samma `equipmentRepository` som utrustningen. |

- **Varför en service här men inte för kategorier/depåer:** rapporterna har en regel som binder ihop två databaser (beslut 9). Utan service skulle routern behöva prata med både MySQL och MongoDB.

---

## Hjälpfunktioner

---

## Felhantering (HTTP-statuskoder)

---

## Frontend

**Klart 2026-12-06.** Lärarens färdiga frontend (`Frontend_NordicRent_Ready/public/`) kopierad till `public/`: `index.html`, `app.js`, `styles.css`. Designen är lärarens, inte min.

**Koppling i `src/app.js`:**

```js
const path = require('node:path');
// … efter alla routrar, före notFound:
app.use(express.static(path.join(__dirname, '..', 'public')));
```

- **`'..'` avviker från lärarens README** (`path.join(__dirname, 'public')`): min `app.js` ligger i `src/`, så `__dirname` = `~/nordicrent-api/src`. Utan `'..'` letar Express i `src/public` → 404.
- **`path.join` + `__dirname`** i stället för `'./public'`: en relativ sökväg utgår från mappen man startar servern i, `__dirname` från mappen filen ligger i.
- **Före `notFound`:** Express provar middleware i ordning. Annars ger `GET /` 404 innan `public/` hunnit letas igenom. Efter API-routrarna, så att `/api/...` inte först letas efter som fil.
- **Samma origin:** frontenden gör `fetch('/api/equipment')` utan värdnamn, så sidan och API:et måste komma från samma server (port 3000). Ingen CORS behövs.
- **`/app.js` i webbläsaren = `public/app.js`**, inte `src/app.js`. `express.static` lämnar bara ut filer i `public/`.

**Vad frontenden använder:**

| I webbläsaren | Anrop | Svar |
|---|---|---|
| Sidan laddas / ↻ Refresh | `GET /api/categories`, `GET /api/depots`, `GET /api/equipment` | 200 (304 om oförändrat) |
| Add equipment | `POST /api/equipment` | 201 |
| Edit | `PUT /api/equipment/:id` (alla fem fälten, även status) | 200 / 409 |
| Delete | `DELETE /api/equipment/:id` | 204 |

- Felmeddelanden läses med `data?.error?.message`, alltså mitt `{ error: { code, message } }`.
- Sök och statusfilter görs i webbläsaren på den redan hämtade listan, inte med `?status=`.

**Min ändring i lärarens frontend:** kategori och depå är `<select>` i stället för fritext (`index.html`). `loadOptions()` i `public/app.js` hämtar `/api/categories` och `/api/depots` med `Promise.all` och fyller dropdownerna med `fillSelect()` (`textContent`, som läraren). Markerad med `// NordicRent change:`. Samma text som i `GET /api/equipment`, så Edit väljer rätt alternativ automatiskt (beslut 3). Backend validerar ändå: `"Rymdskepp"` via Postman → 400 `INVALID_CATEGORY`. Skrivs i README.

**Testat i webbläsaren (2026-12-06), DevTools → Network:** listan 200/304, categories + depots 200, POST 201 (id 23 "Touring Kajak", Single kayak, Östersund), PUT pris 200, DELETE (id 16 → retired), PUT id 4 → *Available* → **409** "The equipment is rented and cannot be set to available" i formuläret (beslut 1, den "faktiska konflikten" till redovisningen).

- **304 Not Modified:** Express skickar en `ETag`. Är svaret oförändrat använder webbläsaren sin sparade kopia. Inget fel.

---

## OpenAPI och Swagger UI

**Klart 2026-12-06.** Tre olika saker (lärarens 05, avsnitt 1): **REST API** = koden i `src/` som svarar. **OpenAPI** = `docs/openapi.yaml`, en beskrivning som inte kör något. **Swagger UI** = webbsidan på `/api-docs` som visar beskrivningen och kan skicka riktiga anrop med *Try it out*. Filen påverkar inte API:ets beteende, men den måste stämma med koden (05, punkt 6).

**Koppling i `src/app.js`** (efter `express.static`, före `notFound`):

```js
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');
// …
const openapi = YAML.load(path.join(__dirname, '..', 'docs', 'openapi.yaml'));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi));
```

- **`'..'`** av samma skäl som `public/`: lärarens exempel förutsätter att `app.js` ligger i roten.
- **`YAML.load` körs en gång vid start**, så servern måste startas om efter ändringar i yaml-filen.
- **`/api-docs` → 301 → `/api-docs/`:** Swagger lägger själv till snedstrecket.

**Uppbyggnad av `docs/openapi.yaml` (OpenAPI 3.0.3):**

| Del | Innehåll |
|---|---|
| `info`, `servers`, `tags` | Titel, `http://localhost:3000`, fem grupper: Health, Equipment, Lookups, Bookings, Reports |
| `paths` | 10 sökvägar, **15 operationer**. Mönstret för varje: sökväg → metod → `parameters` → `requestBody` → `responses` |
| `components.parameters` | `IdPath` (1–2147483647, samma gräns som `parseId`), återanvänds på alla `{id}`-sökvägar |
| `components.schemas` | Error, Equipment, EquipmentInput, EquipmentPatch, Category, Depot, BookingItem, Booking, BookingInput, BookingStatusInput, Report, ReportInput |
| `components.responses` | BadRequest, NotFound, Conflict, UnsupportedMediaType, InternalError, med alla felkoder från koden uppräknade i beskrivningen |

- **`$ref`** pekar på en komponent i stället för att upprepa den (som att anropa en funktion i `utils/`).
- **`Equipment` vs `EquipmentInput`:** det som kommer ut har `id` och bara `available`/`unavailable`. Det som går in har inget `id`. `EquipmentPatch` har `minProperties: 1` (= "Send at least one field to update").
- **`additionalProperties: false`** = okända fält ger 400, som i validatorerna.
- **Egna beslut står i beskrivningarna:** retire i stället för radering, rented-reglerna (beslut 1), namn → id (beslut 3), `quantity` alltid 1 (beslut 4), minst ett dygn (beslut 5), statusbytena (beslut 8), GET-rapporter utan MySQL-koll (beslut 9), v1-checklistor (beslut 10).
- **Fördelning:** 8.1 (installation, health, koppling) och 8.2 (components) skrev jag själv. 8.3–8.5 lades in med AI-hjälp och granskades mot koden. Yaml av den storleken skrivs sällan helt för hand: design first med editor, `swagger-jsdoc` från kommentarer, eller genererat av ramverket.
- **Kontrollerat:** filen läses av `yamljs`, alla `$ref` pekar på något som finns, 15 operationer. `InternalError` används inte av någon rutt än (kan läggas till som `'500'`).
- **Testat i Swagger UI:** health 200, GET equipment med `status=available`, categories 9 st, bookings/1 200 och 999999 → 404, reports/equipment/12 → `200 []`, POST booking med retired artikel 1 → 400 `INVALID_EQUIPMENT` (en kod som står i 400-listan, ingen bokning sparad). Swagger UI stoppar `abc` som id redan i webbläsaren, eftersom schemat säger heltal.

**npm-varningar vid installationen:** `inflight` och `glob@7` (deprecated, 2 moderate) kommer från **yamljs**, som är gammalt. glob används bara i yamljs kommandoradsverktyg, inte i `YAML.load`. Kör **inte** `npm audit fix --force` (byter till ännu äldre `yamljs@0.1.0`). `@scarf/scarf` (statistik via swagger-ui-dist) blockerades av npm och ska inte godkännas. Alternativ om det ska bli helt rent: `js-yaml` (läraren tillåter "likvärdigt verktyg").

---

## Postman

- Lärarens collection + environment importerade 2026-11-28, ändrade efter min databas (namn på kategori/depå i 6 bodies, `missingId` = `999999`, egna requests i 05: retired 12, rented 4 → 409/200, `DELETE` rented → 409, `4294967295` → 400).
- Alla requests körda manuellt 2026-12-13 mot en nyss återställd databas, resultat i `MANUAL_CHECKS.md`. Inga testskript.
- Exporterade 2026-12-13 (Collection v2.1) över de gamla filerna i `postman/`, samma filnamn. Kontrollerat: 39 requests i 6 mappar, inga skript, inga lösenord. `newEquipmentId`/`newBookingId` = `0` i exporten (lärarens platshållare, sätts efter POST).

---

## Lämna in

- [ ] Allt committat och pushat (`git status` tomt).
- [ ] Databasen återställd (`setup.sql` + `seed.sql`) och snabb rökkoll: `npm start`, `/api/health`, `/`, `/api-docs`.
- [ ] ZIP med `git archive` (bara committade filer → ingen `.env`, inga `node_modules`, ingen `NOTES.md`). Kontrollera innehållet med `unzip -l`.
- [ ] Lämna in ZIP:en enligt lärarens instruktion.

---

## Förbättringsförslag (efter v2)

- **Modell och exemplar i två tabeller.** I dag har varje exemplar bara `model_name`, kategori, depå, pris och status. Mer info om själva modellen (längd på skidor, antal personer i tältet, motor eller inte på cykeln) skulle passa i en ny tabell `equipment_models` (modell, kategori, egenskaper, ev. bild/beskrivning) där `equipment` pekar på modellen och bara håller det som gäller exemplaret (depå, status, inköpsdatum). Egenskaperna skiljer sig per kategori, samma problem som `checklist` i MongoDB, så antingen en JSON-kolumn eller kolumner per kategori. Inte i v2: kontraktet och frontenden har bara fem fält, och uppgiften säger att ett fungerande schema inte ska byggas om utan anledning.
- **Översikt för personalen:** en rutt som räknar fram antal lediga per kategori och depå (`COUNT … GROUP BY`), i stället för en `quantity`-kolumn. Motivering till varför `quantity` inte finns står i README ("One row per physical item").

**Beslut 2026-11-28:** finare kategorier i `seed.sql` (9 st, id 1–4 behåller sin betydelse) + 10 nya exemplar (13–22). Modellnamnen ändras inte: kategorin säger redan vilken typ det är.

---

## Öppna frågor

- **Formateringsgenomgång (görs samlat senare):** 2 vs 4 mellanslag i indrag mellan filer, `if(` → `if (`, tomma rader, mellanslag runt `=`.



- **Hyra per timme (3 h, 6 h …)?** Skulle kräva `DATETIME` i stället för `DATE`, timpris och ny överlappskoll, alltså schemaändring. Uppgiften säger att man inte ska bygga om ett fungerande schema utan anledning → läggs som förbättringsförslag, inte i v2.

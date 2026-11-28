# NordicRent API v2 — Projektplan

**Kurs:** API Development & REST API (20 YH-p) · **Inlämning:** ZIP, datum meddelas av läraren · **Redovisning:** meddelas av läraren · **Mål:** VG

> Skapad 2026-11-27. Bygger vidare på MySQL-kursens projekt (se `PROJECT_PLAN.md`, inlämnad 2026-11-19). Uppgiften ligger i `~/Documents/NordicRent_API_v2.zip`.
>
> Planen fylls i tillsammans, steg för steg. **2026-11-27:** alla 8 beslut tagna, roadmap klar.

---

## Kvar att göra

**Nu: steg 3** (utrustning, rutt 2–7) (se [Roadmap](#roadmap)).

- [x] Tagga v1: `git tag -a v1-mysql -m "..."` + `git push origin v1-mysql`
- [x] Port 3000 i `.env`, `.env.example` och fallbacken i `src/server.js`
- [x] `package.json`: `"start": "node src/server.js"`, `main` → `src/server.js`
- [x] Steg 1: hjälpfunktionerna (ApiError, parseId, requireJsonBody, asyncRoute, notFound + errorHandler med MySQL-grenar), testade 2026-11-27
- [x] GRANTs i `setup.sql`: `UPDATE` på `bookings`, `SELECT (customer_id)` på `customers` (beslut 6)
- [x] Steg 2: `src/app.js` (`createApp`, `express.json({ limit: '16kb' })`, `notFound` + `errorHandler` sist) och `src/server.js` (bara start + databaskoll). Testat 2026-11-27: gamla GET-rutter 200, okänd rutt 404, trasig JSON 400, 20 kB body 413

---

## Utgångsläge (från v1)

_Underlag till `STARTING_POINT.md`._

---

## Beslut (API-kontraktet mot min databas)

| # | Fråga | Beslut | Varför |
|---|---|---|---|
| 1 | Status: `available/rented/maintenance/retired` i databasen ↔ `available/unavailable` i API:et (åt båda hållen) | **Ut (DB → API):** `available` → `available`; `rented`, `maintenance`, `retired` → `unavailable`. Alla fyra värden finns kvar i databasen. **In (API → DB):** `rented` sätts bara av bokningarna, aldrig av klienten. Klientens `available` → `available`, `unavailable` → `maintenance`. **Om artikeln är `rented`:** `unavailable` → statusen behålls som `rented` (övriga fält uppdateras); `available` → `409` (t.ex. `EQUIPMENT_RENTED`). DELETE på en uthyrd artikel → också `409` (i v1 blev det 404). Reglerna ligger i servicen. **Retired:** syns aldrig. Alla läsfrågor har `status <> 'retired'`, så retired kommer inte med i listan och `GET /:id` ger 404. | Frontenden och kontraktet känner bara till två värden; databasen behöver fyra för bokningslogiken. Uppgiften: en retired resurs får inte återkomma i den aktiva listan. Frontenden skickar alltid status vid PUT, så en ändring av bara priset får inte göra en uthyrd artikel till `maintenance`. Bara en bokning (retur) får avsluta `rented`. |
| 2 | `purchase_date` är `NOT NULL` men finns inte i kontraktet | POST: dagens datum (`CURRENT_DATE` i INSERT). PUT/PATCH ändrar det aldrig. Visas inte i API:et. | En artikel som läggs in i systemet köps in ungefär då. Kontraktet har bara fem redigerbara fält, så klienten kan inte skicka det. |
| 3 | Kategori och depå skickas som namn: vad händer om namnet inte finns? | Validatorn kollar formatet. Servicen frågar repositoryt om namnet finns, annars `400` (t.ex. `INVALID_CATEGORY` / `INVALID_DEPOT`). | 400 = klienten skickade felaktig data i body. 404 gäller resursen i URL:en. Samma mönster som `INVALID_ROOM` i CampusTalks. |
| 4 | `quantity` i bokningsrader | `quantity` måste vara `1`, annars `400`. | Varje rad i `equipment` är ett fysiskt exemplar med unikt id (t.ex. två Prijon Kodiak = id 1 och 3). Fler exemplar = fler items. `UNIQUE (booking_id, equipment_id)` stoppar samma exemplar två gånger. |
| 5 | Datum: får `startDate` vara samma dag som `endDate`? | Behåller regeln från v1: `endDate` måste vara efter `startDate` (minst ett dygn). | Hyra per dygn, `daily_price` och `DATE`-kolumner. Uppgiften säger: återanvänd dina verkliga bokningsregler. |
| 6 | GRANTs för de nya rutterna | **Räcker redan:** `categories`/`depots` SELECT (rutt 8–9), `bookings`/`booking_lines` SELECT (rutt 10–11). **Nytt:** `UPDATE` på `bookings` (rutt 13). **`customers`:** `GRANT SELECT (customer_id)`, bara kolumnen, så API:et kan kolla att kunden finns men aldrig läsa personuppgifter. DELETE behövs fortfarande inte (soft delete = UPDATE). | Minsta möjliga rättigheter: bara det rutterna faktiskt gör. Kolumn-grant skyddar personuppgifterna i `customers` (samma tanke som i v1, där app-användaren inte fick något där). |
| 7 | Port: 3007 → 3000 | `3000`. Ändras i `.env`, `.env.example` och fallbacken i serverfilen. | Postman-filerna och uppgiftens exempel använder 3000, så läraren kan köra direkt. Kontrollerat 2026-11-27: inget annat lyssnar på 3000. CampusTalks ligger på 3100 via sin `.env`. |
| 8 | Tillåtna statusbyten för bokningar (`PATCH /api/bookings/:id/status`) | Bara tre byten: `confirmed` → `active` (kunden hämtar ut), `confirmed` → `cancelled` (avbokning), `active` → `returned` (återlämning). Allt annat → `409`. Okänt statusvärde (t.ex. `"banana"`) → `400`. Artikeln ändras i **samma transaktion**: `active` → bokningens artiklar blir `rented`, `returned` → `available`. | Följer verkligheten: man kan inte lämna tillbaka något som aldrig hämtats ut. `returned` och `cancelled` är slutlägen. Om en avbokad bokning kunde bli aktiv igen skulle överlappskollen (`IN ('confirmed','active')`) ha missat den under tiden → risk för dubbelbokning. 409 = förfrågan krockar med bokningens nuvarande läge. |

---

## Roadmap

| Steg | Vad | Innehåll | Klart |
|---:|---|---|---|
| 0 | Förberedelse | Tagga v1 (`v1-mysql`), port 3000 (`.env`, `.env.example`, fallback), `"start"`-script och rätt `main` i `package.json` | ✅ |
| 1 | Hjälpfunktioner | `ApiError`, `parseId`, `requireJsonBody`, `asyncRoute`, `errorHandler` (404-fallback, 400 trasig JSON, 413, 500) i `src/utils/` och `src/middleware/`. Mönster: `~/api-kurs/2026-11-23/src/http.js` | ✅ |
| 2 | Dela upp `server.js` | `app.js` (`createApp`, `express.json({limit:'16kb'})`, felhanterare sist) + `server.js` (start, databaskoll). Gamla rutter ska fortfarande fungera efteråt | ✅ |
| 3 | Utrustning (rutt 2–7) | `validateEquipmentBody` (`partial`), `toApiEquipment` + statusmappning, `EquipmentService` (namn → id, rented-regler, 409), `equipment.routes.js`, filter/sortering med vitlista | ☐ |
| 4 | Kategorier och depåer (rutt 8–9) | Repository + routes | ☐ |
| 5 | Bokningar (rutt 10–13) | GRANTs i `setup.sql`, `validateBookingBody` (fixa `validDate`), transaktionen till `BookingRepository`, `BookingService` med statusbyten, `FOR UPDATE` | ☐ |
| 6 | Rapporter (rutt 14–15) | `validateReportBody` (`checklist` som array av strängar), `_id` → `id` | ☐ |
| 7 | Frontend | Kopiera `public/`, `express.static` före 404-fallback, testa lista/skapa/redigera/ta bort, DevTools → Network | ☐ |
| 8 | OpenAPI + Swagger UI | `docs/openapi.yaml` (alla 15 rutter, schemas), `swagger-ui-express` + `yamljs` på `/api-docs` | ☐ |
| 9 | Postman + `MANUAL_CHECKS.md` | Importera, kör manuellt, anteckna faktiska svar, exportera egen collection + environment till `postman/` | ☐ |
| 10 | Dokument + inlämning | `README.md` (inkl. arkitektur), `STARTING_POINT.md`, `.env.example`, ZIP utan `node_modules`/`.env` | ☐ |

`validate*Body` och `toApiEquipment` ligger i steg 3/5/6 eftersom de beror på besluten per resurs; de generella hjälpfunktionerna i steg 1 fungerar likadant överallt.

---

## De 15 rutterna

| Nr | Metod | Endpoint | Fanns i v1? | Status |
|---:|---|---|---|---|
| 1 | GET | `/api/health` | Ja | Ska ses över |
| 2 | GET | `/api/equipment` | Ja (utan filter/sortering) | Ska ses över |
| 3 | GET | `/api/equipment/:id` | Nej | Ny |
| 4 | POST | `/api/equipment` | Ja | Ska ses över |
| 5 | PUT | `/api/equipment/:id` | Ja | Ska ses över |
| 6 | PATCH | `/api/equipment/:id` | Nej | Ny |
| 7 | DELETE | `/api/equipment/:id` | Ja (soft delete, svarar 200) | Ska ses över |
| 8 | GET | `/api/categories` | Nej | Ny |
| 9 | GET | `/api/depots` | Nej | Ny |
| 10 | GET | `/api/bookings` | Nej | Ny |
| 11 | GET | `/api/bookings/:id` | Nej | Ny |
| 12 | POST | `/api/bookings` | Ja (transaktion) | Ska ses över |
| 13 | PATCH | `/api/bookings/:id/status` | Nej | Ny |
| 14 | POST | `/api/reports` | Ja | Ska ses över |
| 15 | GET | `/api/reports/equipment/:id` | Ja | Ska ses över |

---

## Struktur och OOP (Route → Service → Repository)

---

## Hjälpfunktioner

---

## Felhantering (HTTP-statuskoder)

---

## Frontend

---

## OpenAPI och Swagger UI

---

## Postman

---

## Lämna in

---

## Förbättringsförslag (efter v2)

- **Modell och exemplar i två tabeller.** I dag har varje exemplar bara `model_name`, kategori, depå, pris och status. Mer info om själva modellen (längd på skidor, antal personer i tältet, motor eller inte på cykeln) skulle passa i en ny tabell `equipment_models` (modell, kategori, egenskaper, ev. bild/beskrivning) där `equipment` pekar på modellen och bara håller det som gäller exemplaret (depå, status, inköpsdatum). Egenskaperna skiljer sig per kategori, samma problem som `checklist` i MongoDB, så antingen en JSON-kolumn eller kolumner per kategori. Inte i v2: kontraktet och frontenden har bara fem fält, och uppgiften säger att ett fungerande schema inte ska byggas om utan anledning.
- **Översikt för personalen:** en rutt som räknar fram antal lediga per kategori och depå (`COUNT … GROUP BY`), i stället för en `quantity`-kolumn. Motivering till varför `quantity` inte finns står i README ("One row per physical item").

**Beslut 2026-11-28:** finare kategorier i `seed.sql` (9 st, id 1–4 behåller sin betydelse) + 10 nya exemplar (13–22). Modellnamnen ändras inte: kategorin säger redan vilken typ det är.

---

## Öppna frågor

- **Formateringsgenomgång (görs samlat senare):** 2 vs 4 mellanslag i indrag mellan filer, `if(` → `if (`, tomma rader, mellanslag runt `=`.



- **Hyra per timme (3 h, 6 h …)?** Skulle kräva `DATETIME` i stället för `DATE`, timpris och ny överlappskoll, alltså schemaändring. Uppgiften säger att man inte ska bygga om ett fungerande schema utan anledning → läggs som förbättringsförslag, inte i v2.

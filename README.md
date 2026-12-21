# Beursleads Salzburg 2026

Interne webapp van Blom Interieurs voor de opvolging van de beursleads van Alles für den Gast (Messe Salzburg, november 2026): wie doet wat, voor welke relatie en wanneer. Met een overzicht van alle relaties op de kaart, een actieoverzicht per persoon en per relatie een tijdlijn.

## Inloggen

Inloggen gaat met het centrale Blom-account, hetzelfde als op de startpagina (blominterieurs.github.io). Op het adres van de startpagina deel je de inlog met de andere Blom-apps.

Toegang heeft wie een account heeft en bij wie de app **Beursleads Salzburg 2026** aan staat in het gebruikersbeheer (Collectiekeuze, Menu, Gebruikers); beheerders zien altijd alles. Per persoon is in te stellen of die mag bewerken of alleen mag lezen.

Wie acties kan krijgen, zijn de mensen bij wie de app aan staat. Elke actie, afronding en notitie wordt vastgelegd met het account van degene die hem invoert.

## Waar de gegevens staan

In deze repository staan geen relatiegegevens. Alles staat in Supabase, project Database V1, schema `beursleads_2026`:

| Tabel | Inhoud |
| --- | --- |
| `bestanden` | Het Excelbestand met de leads (soort `excel`) en de logo's en foto's (soort `beeld`), als base64 |
| `gebeurtenissen` | Acties, wijzigingen, afrondingen, "niks meer mee doen" en notities. Alleen toevoegen: niets wordt gewijzigd of verwijderd |

De tabellen zijn van buitenaf niet te benaderen. De pagina praat alleen met deze functies, die eerst controleren of je toegang hebt:
`beursleads_2026_ik`, `beursleads_2026_gebruikers`, `beursleads_2026_excel`, `beursleads_2026_beelden`, `beursleads_2026_lees` en `beursleads_2026_voeg_toe`.

## Opbouw

| Pad | Inhoud |
| --- | --- |
| `index.html` | Inlogscherm en de pagina |
| `css/app.css` | Opmaak in de Blom-huisstijl |
| `js/config.js`, `js/opslag.js` | Inloggen en gegevens uit de database |
| `js/app.js` | De app zelf; start na het inloggen |
| `js/vendor/`, `vendor/` | Supabase, Leaflet en SheetJS |

## Lokaal bekijken

Start een server in deze map (`python3 serve.py`) en ga naar http://localhost:8642. Lokaal log je apart in.
Met http://localhost:8642/?lokaal test je zonder database, met het Excel en de beelden uit de eigen map (`data/`, `img/`, niet in de repository). Acties blijven dan alleen in die browser.

## Bronnen

Kaartbeelden: Esri World Imagery, OpenTopoMap. Posities: OpenStreetMap Nominatim. Bibliotheken: Leaflet (BSD-2), SheetJS Community Edition (Apache-2.0), Supabase JS.

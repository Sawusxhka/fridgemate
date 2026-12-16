# FridgeMate – kostenloser iPhone-PWA-Prototyp

## Enthaltene Funktionen
- Lebensmittel hinzufügen, bearbeiten und löschen
- Lagerorte: Kühlschrank, Gefrierschrank, Vorratsschrank
- Menge, MHD/Verbrauchsdatum und Notiz
- Sortierung nach frühestem Datum
- Filter und Suche
- Lokale Speicherung mit IndexedDB
- Grundlegender Offline-Cache (Service Worker)
- Kamera-Scanner-Versuch über die native `BarcodeDetector`-API, falls vom Browser unterstützt

## Noch nicht enthalten
- Automatische Produktnamen-Auflösung aus Barcode-Nummern (dafür wäre eine Produktdatenbank-Anbindung nötig)
- OCR-Erkennung des MHD vom Verpackungsfoto
- Verlässliche Hintergrund-Erinnerungen/Push
- Synchronisierung zwischen Geräten und Backup

## Kostenlos über GitHub Pages veröffentlichen
1. Lege unter https://github.com ein kostenloses Konto an oder melde dich an.
2. Erstelle ein neues Repository, z. B. `fridgemate`.
3. Lade alle Dateien aus diesem Ordner in das Repository hoch (nicht den ZIP-Ordner selbst).
4. Öffne im Repository **Settings → Pages**.
5. Unter **Build and deployment** wähle **Deploy from a branch**.
6. Wähle Branch `main` und Ordner `/ (root)`, dann **Save**.
7. Warte, bis GitHub Pages eine Adresse anzeigt, etwa `https://DEIN-NAME.github.io/fridgemate/`.
8. Öffne diese Adresse in Safari auf dem iPhone.

## Auf dem iPhone installieren
1. Öffne die veröffentlichte HTTPS-Adresse in **Safari**.
2. Tippe auf **Teilen**.
3. Wähle **Zum Home-Bildschirm**.
4. Aktiviere bei Bedarf **Als Web-App öffnen** und tippe auf **Hinzufügen**.

## Wichtige iPhone-Hinweise
- Kamera-Zugriff benötigt HTTPS und eine Nutzeraktion. `BarcodeDetector` ist nicht in allen Safari-/iOS-Versionen verfügbar. Wenn nicht unterstützt, bleibt das manuelle Erfassen möglich.
- Der Service Worker cached die App-Dateien. Die erste Nutzung muss online erfolgen; externe Schriftarten können offline fehlen.
- Daten liegen im Browser-Speicher dieses Geräts. Löschen der Website-Daten oder Entfernen der Web-App kann lokale Daten gefährden. Es gibt noch keinen Export/Cloud-Backup.
- iOS-Web-Apps können lokale Benachrichtigungen je nach Version und Installation unterstützen, aber diese erste Version plant keine zuverlässigen Hintergrundalarme. Bitte regelmäßig öffnen.
- Ein MHD bedeutet nicht automatisch, dass ein Lebensmittel am Folgetag verdorben ist. Verbrauchsdatum („zu verbrauchen bis“) ist sicherheitsrelevanter. Lagerhinweise beachten.

## Lokal testen
Für Service Worker und Kamera muss die App über HTTPS oder einen lokalen Entwicklungsserver laufen. `file://` ist nicht ausreichend. Du kannst z. B. GitHub Pages verwenden.

## Datenschutz
Es gibt keine Anmeldung und keinen eigenen Server. Lebensmittel-Daten werden lokal in IndexedDB gespeichert. Die Google Fonts im CSS werden online von Google geladen; für vollständig lokale Nutzung kannst du den `@import` in `styles.css` entfernen. Danach nutzt die App Systemschriften.

# FridgeMate 1.0

## Auf deinem iPhone aktualisieren
1. ZIP in „Dateien“ antippen. Im entpackten Ordner liegen alle Dateien auf einer Ebene.
2. https://github.com/sawusxhka/fridgemate öffnen. Auf main unter Code → Add file → Upload files alle enthaltenen Dateien gemeinsam auswählen. Im Hauptordner die gleichnamigen Dateien ersetzen und mit Commit changes bestätigen. Falls die Schaltfläche fehlt, in Safari die Desktop-Website anfordern. Pages bleibt auf main und / (root).
3. Nach erfolgreichem Pages-Build die bisherige App bei bestehender Internetverbindung öffnen. Kurz warten, vollständig schließen und erneut öffnen. Das neue Erkennungsmerkmal ist „Mit Kamera scannen“. Die App und ihre Websitedaten zum Aktualisieren nicht löschen. Alte Einträge bleiben bei gleichem Speicherbereich in FridgeMateDB, foods, Version 1. Keine Sicherung oder Synchronisierung. Safari und die Home-Bildschirm-App können getrennte Daten haben.
4. Bei einer Erstinstallation https://sawusxhka.github.io/fridgemate/ in Safari öffnen → Teilen → Zum Home-Bildschirm → Als Web-App öffnen → Hinzufügen.

## Scannen
„Mit Kamera scannen“ antippen und die Rückkamera erlauben. Barcode waagerecht zeigen, bis „2 / 2“ erscheint. Dann nur das vollständige Datum in den Rahmen halten. Für Ruhe und gutes Licht sorgen. Je zwei gleiche Lesungen übernehmen den Vorschlag. TT.MM.JJJJ oder TT.MM.JJ mit Punkt, Schrägstrich oder Bindestrich, zweistellige Jahreszahlen als 20xx. Keine automatische Deutung von Monat/Jahr, Produktionsdatum, Chargennummer oder Datumsart. Auch falsche Werte können zweimal erkannt werden. Bei mehreren Daten nur das gewünschte zeigen.
Vor Speichern Name, Menge, Lagerort, Datum und Datumsart kontrollieren. Beim ersten Scan sind MHD und Kühlschrank voreingestellt, wenn kein Lagerfilter aktiv ist. „Zu verbrauchen bis“ bei Bedarf ausdrücklich wählen. Fehlende Angaben ergänzen. Mit „Direkt zum Datum“ oder „Datum selbst eintragen“ Schritte überspringen. Über den Stift ändern oder löschen.

## Daten und Grenzen
Kamerabilder werden lokal verarbeitet. Für unbekannte EAN-8, EAN-13 und UPC-A wird die Nummer an https://world.openfoodfacts.org gesendet. Der Dienst sieht dabei auch die IP-Adresse. Produktdaten von Open Food Facts und Mitwirkenden, ODbL https://opendatacommons.org/licenses/odbl/1-0/ . Keine Gewähr für richtige oder vollständige Daten. Für Wiederholungsscans merkt sich die App zu jedem gespeicherten Barcode lokal Name, Menge, Lagerort und Datumsart, auch nach Löschen des Bestandseintrags. Kein Datum wird hierfür gespeichert.
Offline nach erfolgreichem Laden und Caching aller App-Dateien nutzbar, soweit iOS den lokalen Speicher behält. Neue Produktabfragen brauchen Internet. Keine Hintergrundalarme. Kamera erfordert HTTPS und Berechtigung. Bei unleserlichen Aufdrucken manuell eintragen.

## Mitgelieferte Software
Apache License 2.0 siehe LICENSE.txt. Unveränderte Builds von @zxing/library 0.21.3 (index.min.js, ZXing contributors), tesseract.js 5.1.1 (tesseract.min.js und worker.min.js, Tesseract.js contributors), tesseract.js-core 5.1.1 (tesseract-core-lstm.wasm.js), @tesseract.js-data/eng 1.0.0 (eng.traineddata.gz, 4.0.0_best_int). Quellen https://github.com/zxing-js/library und https://github.com/naptha/tesseract.js sowie https://github.com/tesseract-ocr/tessdata_fast .

# 0.40.5 – Leistungsentwürfe und Projektsicherung

- Geänderte Leistungsmeldungen werden lokal als Entwurf gesichert. Das Projekt-Dashboard zeigt offene Entwürfe mit direktem Einstieg.
- Eine Änderung an einer bereits gespeicherten Leistung bleibt bis zum Speichern separat. Entwürfe zählen nicht zur Abrechnung und erscheinen nicht im PDF-, ZIP- oder Datenexport eines Abrechnungszettels.
- Neue Feldaufmaßnummern werden beim Speichern vergeben. „Speichern und PDF herunterladen“ speichert die Leistung und vergibt dabei die Nummer.
- Projektsicherungen enthalten Abrechnungszettel, Positionen, Anlagen, Feldaufmaßskizzen mit Bildern, Entwürfe und den Nummernstand. Frühere Sicherungsformate können weiterhin importiert werden.
- Unbenutzte Abrechnungs- und Exportmodule sowie doppelte Planviewer-Logik entfernt. Gemeinsame CSV- und Downloadfunktionen verwendet. Der TypeScript-Build prüft auf ungenutzte lokale Variablen und Parameter.

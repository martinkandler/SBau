# 0.41.1 – Projektabgleich per Datei und Bedienung auf dem iPad

- **Projekt öffnen** bündelt auf der Startseite Projektpakete, den lokalen Projektordner, OneDrive und die bisherige JSON-Sicherung. Der lokale Ordner wird in Browsern mit Ordnerzugriff angeboten.
- Ein vollständiges Projektpaket überträgt den Ausgangsstand. Danach enthalten Änderungsdateien nur geänderte Datensätze, Löschungen und neu benötigte Originaldateien. Abweichende Änderungen an demselben Datensatz werden zur Auswahl angezeigt.
- Projektkarten zeigen den letzten Datei- oder Ordnerabgleich und offene Konflikte. Der lokale Ordnerstatus beschreibt die letzte Aktion der App am Ordner.
- Der Planviewer bündelt Markierungswerkzeuge sowie Anzeige und Filter in zwei einklappbaren Gruppen. Beim Wechsel in die Bauteilakte bleiben die Gruppen zusammen mit dem Planausschnitt erhalten.
- Dokumentimport, Fotofilter und Nachweisstatus sind übersichtlicher angeordnet. Das Titelbild blendet weicher aus. Im Bereichsmenü heißt der Eintrag „Leistungsverzeichnis“.

## Projekt zwischen Laptop und iPad abgleichen

1. Im vorhandenen Projekt unter **Projekteinstellungen → Projektsicherung und Abgleich** ein **Vollständiges Projektpaket** erstellen und in OneDrive ablegen.
2. Auf dem iPad in sbau.akte **Projekt öffnen → Projektpaket oder Änderungsdatei** wählen. Das Ausgangspaket in der Dateien-App unter **OneDrive** auswählen. OneDrive muss dort als Speicherort eingerichtet sein. Das iPad legt eine lokale Projektkopie an.
3. Nach der Arbeit unter **Projekteinstellungen → Projektsicherung und Abgleich** eine **Änderungsdatei erstellen** und in OneDrive ablegen. Auf dem anderen Gerät **Änderungsdatei übernehmen** wählen. Mehrere Dateien in ihrer Erstellungsreihenfolge übernehmen.
4. Bearbeitungen auf dem zweiten Gerät auf dieselbe Weise zurückgeben. Unabhängige Änderungen führt die App zusammen. Bei abweichenden Änderungen am selben Datensatz zeigt sie beide Fassungen zur Auswahl.

Das ist ein manueller Abgleich mit der Dateien-App. Für diesen Weg ist keine eigene Microsoft-Entra-App erforderlich. OneDrive übernimmt den Transport der abgelegten Dateien. Die automatische Ordnerverbindung auf dem PC und die optionale direkte OneDrive-Anbindung bleiben verfügbar.


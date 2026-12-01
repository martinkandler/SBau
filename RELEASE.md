# 0.40.5-hotfix.1 – GitHub-Pages-Build

TypeScript prüft die Anwendung ab `src/main.tsx` sowie die über diesen Einstieg verwendeten Module. Die Prüfung ungenutzter Variablen und Parameter gilt weiterhin für diese Dateien. Dadurch blockiert eine vom früheren Upload übrig gebliebene, unreferenzierte `src/BillingWorkspace.tsx` den Build nicht mehr.

Das ZIP enthält den vollständigen Quellstand. Beim Überkopieren mindestens die neue `tsconfig.json` übernehmen. Die alte `src/BillingWorkspace.tsx` kann aus dem Repository entfernt werden.

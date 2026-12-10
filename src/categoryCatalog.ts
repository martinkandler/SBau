import type {AppCategory} from "./db";
const acceptanceNames=[
 "Baugrund","Spezialtiefbau","Bewehrung","Traggerüst","SpSt, Lager, ÜKO",
 "Abdichtung","Sonstige","Zustandsfestst.+TS-Abn","Schlussabnahme","MA-Abnahme",
];
export const ACCEPTANCE_CATEGORIES:AppCategory[]=[
 {id:"quality:1.6",system:"quality",name:"Abnahmen",code:"1.6",scope:"global",sortOrder:100,active:true,externalFolderPath:"1.6 Abnahmen"},
 ...acceptanceNames.map((name,index):AppCategory=>{
  const code="1.6."+(index+1);
  return {id:"quality:"+code,system:"quality",name,code,parentId:"quality:1.6",scope:"global",
   sortOrder:101+index,active:true,externalFolderPath:"1.6 Abnahmen/"+code+" "+name};
 }),
];

export const STANDARD_CATEGORIES:AppCategory[] = [
  {
    "id": "component:0",
    "system": "component",
    "name": "Ingenieurbau",
    "color": "#2674c7",
    "scope": "global",
    "sortOrder": 0,
    "active": true
  },
  {
    "id": "component:1",
    "system": "component",
    "name": "Stahlbau",
    "color": "#163b78",
    "scope": "global",
    "sortOrder": 1,
    "active": true
  },
  {
    "id": "component:2",
    "system": "component",
    "name": "Erdbau",
    "color": "#91643f",
    "scope": "global",
    "sortOrder": 2,
    "active": true
  },
  {
    "id": "component:3",
    "system": "component",
    "name": "Spezialtiefbau",
    "color": "#9062c5",
    "scope": "global",
    "sortOrder": 3,
    "active": true
  },
  {
    "id": "component:4",
    "system": "component",
    "name": "Gleisbau",
    "color": "#4c9b65",
    "scope": "global",
    "sortOrder": 4,
    "active": true
  },
  {
    "id": "component:5",
    "system": "component",
    "name": "Hochbau",
    "color": "#b18b51",
    "scope": "global",
    "sortOrder": 5,
    "active": true
  },
  {
    "id": "component:6",
    "system": "component",
    "name": "Entwässerung",
    "color": "#58b9e6",
    "scope": "global",
    "sortOrder": 6,
    "active": true
  },
  {
    "id": "component:7",
    "system": "component",
    "name": "Elektrotechnik",
    "color": "#e7b62b",
    "scope": "global",
    "sortOrder": 7,
    "active": true
  },
  {
    "id": "component:8",
    "system": "component",
    "name": "Außenanlagen",
    "color": "#2b9a78",
    "scope": "global",
    "sortOrder": 8,
    "active": true
  },
  {
    "id": "component:9",
    "system": "component",
    "name": "Sonstiges",
    "color": "#89939e",
    "scope": "global",
    "sortOrder": 9,
    "active": true
  },
  {
    "id": "plan:3.2.2",
    "system": "plan",
    "name": "Stahllisten, Materiallisten",
    "code": "3.2.2",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.2 Stahllisten, Materiallisten",
    "scope": "global",
    "sortOrder": 10,
    "active": true
  },
  {
    "id": "plan:3.2.3",
    "system": "plan",
    "name": "Übersichtspläne",
    "code": "3.2.3",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.3 Übersichtspläne",
    "scope": "global",
    "sortOrder": 11,
    "active": true
  },
  {
    "id": "plan:3.2.4",
    "system": "plan",
    "name": "Absteckung",
    "code": "3.2.4",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.4 Absteckung",
    "scope": "global",
    "sortOrder": 12,
    "active": true
  },
  {
    "id": "plan:3.2.5",
    "system": "plan",
    "name": "Abbruch",
    "code": "3.2.5",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.5 Abbruch",
    "scope": "global",
    "sortOrder": 13,
    "active": true
  },
  {
    "id": "plan:3.2.6",
    "system": "plan",
    "name": "Gründungspfähle",
    "code": "3.2.6",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.6 Gründungspfähle",
    "scope": "global",
    "sortOrder": 14,
    "active": true
  },
  {
    "id": "plan:3.2.7",
    "system": "plan",
    "name": "Baugruben+Stb",
    "code": "3.2.7",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.7 Baugruben+Stb",
    "scope": "global",
    "sortOrder": 15,
    "active": true
  },
  {
    "id": "plan:3.2.8",
    "system": "plan",
    "name": "Schalung",
    "code": "3.2.8",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.8 Schalung",
    "scope": "global",
    "sortOrder": 16,
    "active": true
  },
  {
    "id": "plan:3.2.9",
    "system": "plan",
    "name": "Bewehrung",
    "code": "3.2.9",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.9 Bewehrung",
    "scope": "global",
    "sortOrder": 17,
    "active": true
  },
  {
    "id": "plan:3.2.10",
    "system": "plan",
    "name": "Abdichtung",
    "code": "3.2.10",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.10 Abdichtung",
    "scope": "global",
    "sortOrder": 18,
    "active": true
  },
  {
    "id": "plan:3.2.11",
    "system": "plan",
    "name": "Erdung",
    "code": "3.2.11",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.11 Erdung",
    "scope": "global",
    "sortOrder": 19,
    "active": true
  },
  {
    "id": "plan:3.2.12",
    "system": "plan",
    "name": "Fertigteile",
    "code": "3.2.12",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.12 Fertigteile",
    "scope": "global",
    "sortOrder": 20,
    "active": true
  },
  {
    "id": "plan:3.2.13",
    "system": "plan",
    "name": "Entwässerung",
    "code": "3.2.13",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.13 Entwässerung",
    "scope": "global",
    "sortOrder": 21,
    "active": true
  },
  {
    "id": "plan:3.2.14",
    "system": "plan",
    "name": "Geländer",
    "code": "3.2.14",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.14 Geländer",
    "scope": "global",
    "sortOrder": 22,
    "active": true
  },
  {
    "id": "plan:3.2.15",
    "system": "plan",
    "name": "Lager",
    "code": "3.2.15",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.15 Lager",
    "scope": "global",
    "sortOrder": 23,
    "active": true
  },
  {
    "id": "plan:3.2.16",
    "system": "plan",
    "name": "ÜKO",
    "code": "3.2.16",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.16 ÜKO",
    "scope": "global",
    "sortOrder": 24,
    "active": true
  },
  {
    "id": "plan:3.2.17",
    "system": "plan",
    "name": "LSW",
    "code": "3.2.17",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.17 LSW",
    "scope": "global",
    "sortOrder": 25,
    "active": true
  },
  {
    "id": "plan:3.2.18",
    "system": "plan",
    "name": "TG+Gründung",
    "code": "3.2.18",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.18 TG+Gründung",
    "scope": "global",
    "sortOrder": 26,
    "active": true
  },
  {
    "id": "plan:3.2.19",
    "system": "plan",
    "name": "Hilfsbrücken",
    "code": "3.2.19",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.19 Hilfsbrücken",
    "scope": "global",
    "sortOrder": 27,
    "active": true
  },
  {
    "id": "plan:3.2.20",
    "system": "plan",
    "name": "Außenanlagen",
    "code": "3.2.20",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.20 Außenanlagen",
    "scope": "global",
    "sortOrder": 28,
    "active": true
  },
  {
    "id": "plan:3.2.21",
    "system": "plan",
    "name": "Stahlbau",
    "code": "3.2.21",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.21 Stahlbau",
    "scope": "global",
    "sortOrder": 29,
    "active": true
  },
  {
    "id": "plan:3.2.22",
    "system": "plan",
    "name": "Straßenbau + Ausgleichsgradiente",
    "code": "3.2.22",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.22 Straßenbau + Ausgleichsgradiente",
    "scope": "global",
    "sortOrder": 30,
    "active": true
  },
  {
    "id": "plan:3.2.23",
    "system": "plan",
    "name": "Tiefbau",
    "code": "3.2.23",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.23 Tiefbau",
    "scope": "global",
    "sortOrder": 31,
    "active": true
  },
  {
    "id": "plan:3.2.24",
    "system": "plan",
    "name": "Kabeltiefbau",
    "code": "3.2.24",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.24 Kabeltiefbau",
    "scope": "global",
    "sortOrder": 32,
    "active": true
  },
  {
    "id": "plan:3.2.25",
    "system": "plan",
    "name": "Oberbau",
    "code": "3.2.25",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.25 Oberbau",
    "scope": "global",
    "sortOrder": 33,
    "active": true
  },
  {
    "id": "plan:3.2.26",
    "system": "plan",
    "name": "Bahnsteige",
    "code": "3.2.26",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.26 Bahnsteige",
    "scope": "global",
    "sortOrder": 34,
    "active": true
  },
  {
    "id": "plan:3.2.27",
    "system": "plan",
    "name": "EEA 50Hz",
    "code": "3.2.27",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.27 EEA 50Hz",
    "scope": "global",
    "sortOrder": 35,
    "active": true
  },
  {
    "id": "plan:3.2.28",
    "system": "plan",
    "name": "EEA Bahnstrom",
    "code": "3.2.28",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.28 EEA Bahnstrom",
    "scope": "global",
    "sortOrder": 36,
    "active": true
  },
  {
    "id": "plan:3.2.29",
    "system": "plan",
    "name": "OLA",
    "code": "3.2.29",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.29 OLA",
    "scope": "global",
    "sortOrder": 37,
    "active": true
  },
  {
    "id": "plan:3.2.30",
    "system": "plan",
    "name": "TK",
    "code": "3.2.30",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.30 TK",
    "scope": "global",
    "sortOrder": 38,
    "active": true
  },
  {
    "id": "plan:3.2.31",
    "system": "plan",
    "name": "LST",
    "code": "3.2.31",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.31 LST",
    "scope": "global",
    "sortOrder": 39,
    "active": true
  },
  {
    "id": "plan:3.2.32",
    "system": "plan",
    "name": "Vorspannung",
    "code": "3.2.32",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.32 Vorspannung",
    "scope": "global",
    "sortOrder": 40,
    "active": true
  },
  {
    "id": "plan:3.2.33",
    "system": "plan",
    "name": "Steinversetzpläne",
    "code": "3.2.33",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.33 Steinversetzpläne",
    "scope": "global",
    "sortOrder": 41,
    "active": true
  },
  {
    "id": "plan:3.2.34",
    "system": "plan",
    "name": "Statiken",
    "code": "3.2.34",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.34 Statiken",
    "scope": "global",
    "sortOrder": 42,
    "active": true
  },
  {
    "id": "plan:3.2.35",
    "system": "plan",
    "name": "Grundlagen AG",
    "code": "3.2.35",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.35 Grundlagen AG",
    "scope": "global",
    "sortOrder": 43,
    "active": true
  },
  {
    "id": "plan:3.2.36",
    "system": "plan",
    "name": "BP Bauende",
    "code": "3.2.36",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.36 BP Bauende",
    "scope": "global",
    "sortOrder": 44,
    "active": true
  },
  {
    "id": "plan:3.2.37",
    "system": "plan",
    "name": "Sonstige Pläne",
    "code": "3.2.37",
    "externalFolderPath": "3 TBA/3.2 Pläne/3.2.37 Sonstige Pläne",
    "scope": "global",
    "sortOrder": 45,
    "active": true
  },
  {
    "id": "quality:3.6",
    "system": "quality",
    "name": "ÜK II – Beton",
    "code": "3.6",
    "scope": "global",
    "sortOrder": 46,
    "active": true
  },
  {
    "id": "quality:3.7",
    "system": "quality",
    "name": "Qualitätsunterlagen",
    "code": "3.7",
    "scope": "global",
    "sortOrder": 47,
    "active": true
  },
  {
    "id": "quality:3.11",
    "system": "quality",
    "name": "Stahlbau / 3_QM",
    "code": "3.11",
    "scope": "global",
    "sortOrder": 48,
    "active": true
  },
  {
    "id": "quality:3.6.1",
    "system": "quality",
    "name": "Anmeldung",
    "parentId": "quality:3.6",
    "code": "3.6.1",
    "externalFolderPath": "3 TBA/3.6 ÜK II/3.6.1 Anmeldung",
    "scope": "global",
    "sortOrder": 49,
    "active": true
  },
  {
    "id": "quality:3.6.2",
    "system": "quality",
    "name": "Sortenverz., Techn. LV",
    "parentId": "quality:3.6",
    "code": "3.6.2",
    "externalFolderPath": "3 TBA/3.6 ÜK II/3.6.2 Sortenverz., Techn. LV",
    "scope": "global",
    "sortOrder": 50,
    "active": true
  },
  {
    "id": "quality:3.6.3",
    "system": "quality",
    "name": "Lieferscheine",
    "parentId": "quality:3.6",
    "code": "3.6.3",
    "externalFolderPath": "3 TBA/3.6 ÜK II/3.6.3 Lieferscheine",
    "scope": "global",
    "sortOrder": 51,
    "active": true
  },
  {
    "id": "quality:3.6.4",
    "system": "quality",
    "name": "Prüfzeugnisse",
    "parentId": "quality:3.6",
    "code": "3.6.4",
    "externalFolderPath": "3 TBA/3.6 ÜK II/3.6.4 Prüfzeugnisse",
    "scope": "global",
    "sortOrder": 52,
    "active": true
  },
  {
    "id": "quality:3.6.5",
    "system": "quality",
    "name": "Sonstiges",
    "parentId": "quality:3.6",
    "code": "3.6.5",
    "externalFolderPath": "3 TBA/3.6 ÜK II/3.6.5 Sonstiges",
    "scope": "global",
    "sortOrder": 53,
    "active": true
  },
  {
    "id": "quality:3.7.1",
    "system": "quality",
    "name": "Erdbau",
    "parentId": "quality:3.7",
    "code": "3.7.1",
    "externalFolderPath": "3 TBA/3.7 Qualitätsunterlagen/3.7.1 Erdbau",
    "scope": "global",
    "sortOrder": 54,
    "active": true
  },
  {
    "id": "quality:3.7.2",
    "system": "quality",
    "name": "Spezialtiefbau",
    "parentId": "quality:3.7",
    "code": "3.7.2",
    "externalFolderPath": "3 TBA/3.7 Qualitätsunterlagen/3.7.2 Spezialtiefbau",
    "scope": "global",
    "sortOrder": 55,
    "active": true
  },
  {
    "id": "quality:3.7.3",
    "system": "quality",
    "name": "Bewehrung",
    "parentId": "quality:3.7",
    "code": "3.7.3",
    "externalFolderPath": "3 TBA/3.7 Qualitätsunterlagen/3.7.3 Bewehrung",
    "scope": "global",
    "sortOrder": 56,
    "active": true
  },
  {
    "id": "quality:3.7.4",
    "system": "quality",
    "name": "Spannstahl",
    "parentId": "quality:3.7",
    "code": "3.7.4",
    "externalFolderPath": "3 TBA/3.7 Qualitätsunterlagen/3.7.4 Spannstahl",
    "scope": "global",
    "sortOrder": 57,
    "active": true
  },
  {
    "id": "quality:3.7.5",
    "system": "quality",
    "name": "Lager, ÜKO",
    "parentId": "quality:3.7",
    "code": "3.7.5",
    "externalFolderPath": "3 TBA/3.7 Qualitätsunterlagen/3.7.5 Lager, ÜKO",
    "scope": "global",
    "sortOrder": 58,
    "active": true
  },
  {
    "id": "quality:3.7.6",
    "system": "quality",
    "name": "Einbauteile",
    "parentId": "quality:3.7",
    "code": "3.7.6",
    "externalFolderPath": "3 TBA/3.7 Qualitätsunterlagen/3.7.6 Einbauteile",
    "scope": "global",
    "sortOrder": 59,
    "active": true
  },
  {
    "id": "quality:3.7.7",
    "system": "quality",
    "name": "Abdichtung",
    "parentId": "quality:3.7",
    "code": "3.7.7",
    "externalFolderPath": "3 TBA/3.7 Qualitätsunterlagen/3.7.7 Abdichtung",
    "scope": "global",
    "sortOrder": 60,
    "active": true
  },
  {
    "id": "quality:3.7.8",
    "system": "quality",
    "name": "Gleisbau",
    "parentId": "quality:3.7",
    "code": "3.7.8",
    "externalFolderPath": "3 TBA/3.7 Qualitätsunterlagen/3.7.8 Gleisbau",
    "scope": "global",
    "sortOrder": 61,
    "active": true
  },
  {
    "id": "quality:3.7.9",
    "system": "quality",
    "name": "Straßenbau",
    "parentId": "quality:3.7",
    "code": "3.7.9",
    "externalFolderPath": "3 TBA/3.7 Qualitätsunterlagen/3.7.9 Straßenbau",
    "scope": "global",
    "sortOrder": 62,
    "active": true
  },
  {
    "id": "quality:3.7.10",
    "system": "quality",
    "name": "Eigenüberwachung",
    "parentId": "quality:3.7",
    "code": "3.7.10",
    "externalFolderPath": "3 TBA/3.7 Qualitätsunterlagen/3.7.10 Eigenüberwachung",
    "scope": "global",
    "sortOrder": 63,
    "active": true
  },
  {
    "id": "quality:3.7.11",
    "system": "quality",
    "name": "Vermessung für AG",
    "parentId": "quality:3.7",
    "code": "3.7.11",
    "externalFolderPath": "3 TBA/3.7 Qualitätsunterlagen/3.7.11 Vermessung für AG",
    "scope": "global",
    "sortOrder": 64,
    "active": true
  },
  {
    "id": "quality:3.7.12",
    "system": "quality",
    "name": "Sonstiges",
    "parentId": "quality:3.7",
    "code": "3.7.12",
    "externalFolderPath": "3 TBA/3.7 Qualitätsunterlagen/3.7.12 Sonstiges",
    "scope": "global",
    "sortOrder": 65,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku",
    "system": "quality",
    "name": "3.1_Schweißt. Doku",
    "parentId": "quality:3.11",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku",
    "scope": "global",
    "sortOrder": 66,
    "active": true
  },
  {
    "id": "quality:steel:3.2_Sonstiges",
    "system": "quality",
    "name": "3.2_Sonstiges",
    "parentId": "quality:3.11",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.2_Sonstiges",
    "scope": "global",
    "sortOrder": 67,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/00_Schweiß- und Fachtechnische Prüfung",
    "system": "quality",
    "name": "00_Schweiß- und Fachtechnische Prüfung",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/00_Schweiß- und Fachtechnische Prüfung",
    "scope": "global",
    "sortOrder": 68,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/01_schweißt. QM Unterlage_Schweißfolge",
    "system": "quality",
    "name": "01_schweißt. QM Unterlage_Schweißfolge",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/01_schweißt. QM Unterlage_Schweißfolge",
    "scope": "global",
    "sortOrder": 69,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/02_Prüfberichte",
    "system": "quality",
    "name": "02_Prüfberichte",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/02_Prüfberichte",
    "scope": "global",
    "sortOrder": 70,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/03_FÜBs Fertigungsüberwachungsberichte",
    "system": "quality",
    "name": "03_FÜBs Fertigungsüberwachungsberichte",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/03_FÜBs Fertigungsüberwachungsberichte",
    "scope": "global",
    "sortOrder": 71,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/04_Teillieferfreigaben",
    "system": "quality",
    "name": "04_Teillieferfreigaben",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/04_Teillieferfreigaben",
    "scope": "global",
    "sortOrder": 72,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/05_WPSen",
    "system": "quality",
    "name": "05_WPSen",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/05_WPSen",
    "scope": "global",
    "sortOrder": 73,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/06_Schweißerprüfbescheinigungen",
    "system": "quality",
    "name": "06_Schweißerprüfbescheinigungen",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/06_Schweißerprüfbescheinigungen",
    "scope": "global",
    "sortOrder": 74,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/07_Schweißaufsicht- ZFP Personal",
    "system": "quality",
    "name": "07_Schweißaufsicht- ZFP Personal",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/07_Schweißaufsicht- ZFP Personal",
    "scope": "global",
    "sortOrder": 75,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/08_Begleitkarten",
    "system": "quality",
    "name": "08_Begleitkarten",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/08_Begleitkarten",
    "scope": "global",
    "sortOrder": 76,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/09_Geometriekontrolle",
    "system": "quality",
    "name": "09_Geometriekontrolle",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/09_Geometriekontrolle",
    "scope": "global",
    "sortOrder": 77,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/10_Schweißnahtprüfplan",
    "system": "quality",
    "name": "10_Schweißnahtprüfplan",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/10_Schweißnahtprüfplan",
    "scope": "global",
    "sortOrder": 78,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/11_Sichtprüfung und Prüfberichte",
    "system": "quality",
    "name": "11_Sichtprüfung und Prüfberichte",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/11_Sichtprüfung und Prüfberichte",
    "scope": "global",
    "sortOrder": 79,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/12_Magnetpulverprüfung und Prüfberichte",
    "system": "quality",
    "name": "12_Magnetpulverprüfung und Prüfberichte",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/12_Magnetpulverprüfung und Prüfberichte",
    "scope": "global",
    "sortOrder": 80,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/13_ Ultraschallprüfung und Prüfberichte",
    "system": "quality",
    "name": "13_ Ultraschallprüfung und Prüfberichte",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/13_ Ultraschallprüfung und Prüfberichte",
    "scope": "global",
    "sortOrder": 81,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/14_RT-Prüfung und Prüfberichte",
    "system": "quality",
    "name": "14_RT-Prüfung und Prüfberichte",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/14_RT-Prüfung und Prüfberichte",
    "scope": "global",
    "sortOrder": 82,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/15_Herstellerqualifikationen",
    "system": "quality",
    "name": "15_Herstellerqualifikationen",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/15_Herstellerqualifikationen",
    "scope": "global",
    "sortOrder": 83,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/16_CE Leistungserklärung",
    "system": "quality",
    "name": "16_CE Leistungserklärung",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/16_CE Leistungserklärung",
    "scope": "global",
    "sortOrder": 84,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/17_Konformität gem. Ril804",
    "system": "quality",
    "name": "17_Konformität gem. Ril804",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/17_Konformität gem. Ril804",
    "scope": "global",
    "sortOrder": 85,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/18_Materialnachweise",
    "system": "quality",
    "name": "18_Materialnachweise",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/18_Materialnachweise",
    "scope": "global",
    "sortOrder": 86,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/19_Schweißzusatzwerkstoffe",
    "system": "quality",
    "name": "19_Schweißzusatzwerkstoffe",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/19_Schweißzusatzwerkstoffe",
    "scope": "global",
    "sortOrder": 87,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/20_Verbindungsmittel",
    "system": "quality",
    "name": "20_Verbindungsmittel",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/20_Verbindungsmittel",
    "scope": "global",
    "sortOrder": 88,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/21_Lieferscheine Komponenten",
    "system": "quality",
    "name": "21_Lieferscheine Komponenten",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/21_Lieferscheine Komponenten",
    "scope": "global",
    "sortOrder": 89,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/22_Arbeitsproben",
    "system": "quality",
    "name": "22_Arbeitsproben",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/22_Arbeitsproben",
    "scope": "global",
    "sortOrder": 90,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/23_Verschraubungsprotokolle",
    "system": "quality",
    "name": "23_Verschraubungsprotokolle",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/23_Verschraubungsprotokolle",
    "scope": "global",
    "sortOrder": 91,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/24_ Dichtheitsprüfung",
    "system": "quality",
    "name": "24_ Dichtheitsprüfung",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/24_ Dichtheitsprüfung",
    "scope": "global",
    "sortOrder": 92,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/25_ Korrosionsschutz",
    "system": "quality",
    "name": "25_ Korrosionsschutz",
    "parentId": "quality:steel:3.1_Schweißt. Doku",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/25_ Korrosionsschutz",
    "scope": "global",
    "sortOrder": 93,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/18_Materialnachweise/0_Materialzuordnung",
    "system": "quality",
    "name": "0_Materialzuordnung",
    "parentId": "quality:steel:3.1_Schweißt. Doku/18_Materialnachweise",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/18_Materialnachweise/0_Materialzuordnung",
    "scope": "global",
    "sortOrder": 94,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/18_Materialnachweise/Blech",
    "system": "quality",
    "name": "Blech",
    "parentId": "quality:steel:3.1_Schweißt. Doku/18_Materialnachweise",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/18_Materialnachweise/Blech",
    "scope": "global",
    "sortOrder": 95,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/18_Materialnachweise/Träger",
    "system": "quality",
    "name": "Träger",
    "parentId": "quality:steel:3.1_Schweißt. Doku/18_Materialnachweise",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/18_Materialnachweise/Träger",
    "scope": "global",
    "sortOrder": 96,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/25_ Korrosionsschutz/001_Protokolle",
    "system": "quality",
    "name": "001_Protokolle",
    "parentId": "quality:steel:3.1_Schweißt. Doku/25_ Korrosionsschutz",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/25_ Korrosionsschutz/001_Protokolle",
    "scope": "global",
    "sortOrder": 97,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/25_ Korrosionsschutz/002_Lieferscheine",
    "system": "quality",
    "name": "002_Lieferscheine",
    "parentId": "quality:steel:3.1_Schweißt. Doku/25_ Korrosionsschutz",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/25_ Korrosionsschutz/002_Lieferscheine",
    "scope": "global",
    "sortOrder": 98,
    "active": true
  },
  {
    "id": "quality:steel:3.1_Schweißt. Doku/25_ Korrosionsschutz/003_Zeugnisse Beschichtungsstoffe",
    "system": "quality",
    "name": "003_Zeugnisse Beschichtungsstoffe",
    "parentId": "quality:steel:3.1_Schweißt. Doku/25_ Korrosionsschutz",
    "externalFolderPath": "3 TBA/3.11 Stahlbau/3_QM/3.1_Schweißt. Doku/25_ Korrosionsschutz/003_Zeugnisse Beschichtungsstoffe",
    "scope": "global",
    "sortOrder": 99,
    "active": true
  },
  ...ACCEPTANCE_CATEGORIES
];

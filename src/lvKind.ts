export const lvKind=(kind:string):'Vertrag'|'Nachtrag'=>/^nachtrag\b/i.test(kind)?'Nachtrag':'Vertrag';

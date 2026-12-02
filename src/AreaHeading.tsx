import {BookOpen,Building2,Calculator,Camera,ClipboardList,FileCheck2,FolderTree,HardHat,Image,LayoutDashboard,Map,Settings} from 'lucide-react';
import type {ReactNode} from 'react';

const icons={
 Dashboard:LayoutDashboard,Übersichtspläne:Map,Planverwaltung:FolderTree,Bestandsplanung:Image,
 Bauwerke:Building2,Bauteile:HardHat,Fotodokumentation:Camera,Qualitätsnachweise:FileCheck2,
 Nachweisübersicht:FileCheck2,Gesamtdokumentation:BookOpen,Leistungsverzeichnis:ClipboardList,
 Abrechnung:Calculator,Einstellungen:Settings,
} as const;

export function AreaIcon({area,size=16}:{area:string;size?:number}){
 const Icon=icons[area as keyof typeof icons]||ClipboardList;
 return <Icon size={size} aria-hidden="true"/>;
}

export default function AreaHeading({area,children}:{area:string;children?:ReactNode}){
 return <h2 className="area-heading"><AreaIcon area={area} size={22}/>{children||area}</h2>;
}

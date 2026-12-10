import type {Part,Photo} from './db';

export function photoPartIds(photo:Photo){
 return photo.partIds??(photo.partId?[photo.partId]:[]);
}

export function photoBuildingIds(photo:Photo,parts:Part[]){
 const explicit=photo.buildingIds??(photo.buildingId?[photo.buildingId]:[]);
 const linked=photoPartIds(photo).map(id=>parts.find(part=>part.id===id)?.buildingId||'');
 return [...new Set([...explicit,...linked].filter(Boolean))];
}

export function assignPhotoScope(photo:Photo,buildingIds:string[],partIds:string[]):Photo{
 return {...photo,buildingIds,partIds,buildingId:buildingIds[0],partId:partIds[0]||''};
}

export function photoLocation(photo:Photo){
 return [...new Set([photo.location?.trim(),photo.position?.trim()].filter(Boolean))].join(' · ');
}

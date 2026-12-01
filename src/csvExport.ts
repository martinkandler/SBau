import {downloadBlob} from './pdfExport';

export function downloadCsv(rows:readonly (readonly (string|number)[])[],fileName:string){
 const quote=(value:string|number)=>'"'+String(value).replace(/"/g,'""')+'"';
 const csv='\uFEFF'+rows.map(row=>row.map(quote).join(';')).join('\r\n');
 downloadBlob(new Blob([csv],{type:'text/csv;charset=utf-8'}),fileName);
}

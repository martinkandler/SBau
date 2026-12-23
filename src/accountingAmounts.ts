import type {AccountingEntry, LVPosition} from './db';

const euro = new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'});

export function parseQuantity(text:unknown):number|undefined{
 if(typeof text!=='string')return;
 const value=text.trim();
 const german=/^[+-]?(?:\d+|\d{1,3}([. ])\d{3}(?:\1\d{3})*)(?:,\d+)?$/;
 const decimalPoint=/^[+-]?\d+\.\d+$/;
 const number=german.test(value)?Number(value.replace(/[. ]/g,'').replace(',','.')):
  decimalPoint.test(value)?Number(value):NaN;
 return Number.isFinite(number)&&Math.abs(number)<=Number.MAX_SAFE_INTEGER?number:undefined;
}

export function entryAmount(entry:AccountingEntry,position?:LVPosition):number|undefined{
 if(entry.entryType==='Hinweis'||entry.extraPositionIds?.length)return;
 if(!position||!Number.isFinite(position.unitPrice)||position.rowType==='Titel'||position.rowType==='Untertitel')return;
 const quantity=parseQuantity(entry.quantityText);
 if(quantity===undefined)return;
 return amountForQuantity(quantity,position.unitPrice);
}

export function amountForQuantity(quantity:number,unitPrice:number):number|undefined{
 const cents=quantity*unitPrice*100;
 const absolute=Math.abs(cents);
 const rounded=Number.isInteger(cents)?cents:Math.round(absolute+Number.EPSILON*absolute)*Math.sign(cents);
 return Number.isSafeInteger(rounded)?rounded||0:undefined;
}

export const formatAmount=(cents:number)=>euro.format(cents/100);

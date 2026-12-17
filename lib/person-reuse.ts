import type {FilingAddress} from "./address-entry";
export type ReusablePerson={name:string;title?:string;address?:FilingAddress};
export function reusablePeople(answers:Record<string,unknown>,fieldId:string,activeIds:string[]):{id:string;label:string;person:ReusablePerson}[]{
 const result:{id:string;label:string;person:ReusablePerson}[]=[],seen=new Set<string>();
 for(const id of activeIds){if(id===fieldId||!Array.isArray(answers[id]))continue;
  for(const [i,value] of (answers[id] as unknown[]).entries()){
   if(!value||typeof value!=="object"||Array.isArray(value))continue;
   const p=value as ReusablePerson;
   if(typeof p.name!=="string"||!p.name.trim())continue;
   const k=JSON.stringify([p.name.trim().toLowerCase(),p.address??null]);if(seen.has(k))continue;seen.add(k);
   result.push({id:id+":"+i,label:p.name.trim()+" ("+id+")",person:{name:p.name.trim(),...(p.address?{address:{...p.address}}:{})}});
  }
 }
 return result;
}
export function copyPerson(person:ReusablePerson,withAddress:boolean):ReusablePerson{return {name:person.name,...(withAddress&&person.address?{address:{...person.address}}:{})};}

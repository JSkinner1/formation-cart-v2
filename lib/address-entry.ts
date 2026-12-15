// Shared address types and pure parsing. No external calls or credentials.
export type FilingAddress={street:string;line2:string;city:string;state:string;postalCode:string;country:string};
export const emptyAddress:FilingAddress={street:"",line2:"",city:"",state:"",postalCode:"",country:""};
export const US_REGIONS = Object.entries({AL:"Alabama",AK:"Alaska",AZ:"Arizona",AR:"Arkansas",CA:"California",CO:"Colorado",CT:"Connecticut",DE:"Delaware",DC:"District of Columbia",FL:"Florida",GA:"Georgia",HI:"Hawaii",ID:"Idaho",IL:"Illinois",IN:"Indiana",IA:"Iowa",KS:"Kansas",KY:"Kentucky",LA:"Louisiana",ME:"Maine",MD:"Maryland",MA:"Massachusetts",MI:"Michigan",MN:"Minnesota",MS:"Mississippi",MO:"Missouri",MT:"Montana",NE:"Nebraska",NV:"Nevada",NH:"New Hampshire",NJ:"New Jersey",NM:"New Mexico",NY:"New York",NC:"North Carolina",ND:"North Dakota",OH:"Ohio",OK:"Oklahoma",OR:"Oregon",PA:"Pennsylvania",RI:"Rhode Island",SC:"South Carolina",SD:"South Dakota",TN:"Tennessee",TX:"Texas",UT:"Utah",VT:"Vermont",VA:"Virginia",WA:"Washington",WV:"West Virginia",WI:"Wisconsin",WY:"Wyoming",PR:"Puerto Rico",AS:"American Samoa",GU:"Guam",MP:"Northern Mariana Islands",VI:"U.S. Virgin Islands",AA:"Armed Forces Americas",AE:"Armed Forces Europe",AP:"Armed Forces Pacific"});
const countryCodes="AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ");
const names=new Intl.DisplayNames(["en"],{type:"region"});
export const COUNTRIES=countryCodes.filter(c=>!["AS","GU","MP","PR","VI","UM","US"].includes(c)).map(c=>[c,names.of(c)??c] as const).sort((a,b)=>a[1].localeCompare(b[1]));
export function normalizeCountry(value:string){const v=value.trim();if(/^(US|USA|United States|United States of America)$/i.test(v))return "US";return COUNTRIES.find(([c,n])=>c===v.toUpperCase()||n.toLowerCase()===v.toLowerCase())?.[0]??v;}
export function normalizeRegion(value:string){const v=value.trim();return US_REGIONS.find(([c,n])=>c===v.toUpperCase()||n.toLowerCase()===v.toLowerCase())?.[0]??v;}
export function obj(v:unknown):Record<string,unknown>{return v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};}
const str=(v:unknown,max=200)=>typeof v==="string"&&v.length<=max?v.trim():"";
export const physicalBox=/\bP\.?\s*O\.?\s*Box\b|\bPost Office Box\b/i;
export type AddressSuggestion=FilingAddress & {needsUnit:boolean};
export function parseSuggestions(payload:unknown,requiredState?:string,streetOnly=false):AddressSuggestion[]{
 const results=obj(payload).suggestions;if(!Array.isArray(results))return [];
 return results.slice(0,10).flatMap(raw=>{
  const x=obj(raw),street=str(x.street_line),city=str(x.city),state=str(x.state,2),postalCode=str(x.zipcode,10),secondary=str(x.secondary);
  if(!street||!city||!US_REGIONS.some(([c])=>c===state)||!/^\d{5}(?:-\d{4})?$/.test(postalCode)||requiredState&&state!==requiredState||streetOnly&&physicalBox.test(street))return [];
  // A collapsed unit group is not a confirmed suite. Keep it blank for entry.
  const needsUnit=Number(x.entries)>1;
  return [{street:[str(x.urbanization),street].filter(Boolean).join(" "),line2:needsUnit?"":secondary,city,state,postalCode,country:"US",needsUnit}];
 });
}
export type AddressCheck={status:"matched"|"review";county:string|null;countyFips:string|null;message:string;physicalCounty:boolean};
export function parseAddressCheck(payload:unknown,expectedState:string,streetOnly:boolean):AddressCheck{
 const review=(message:string):AddressCheck=>({status:"review",county:null,countyFips:null,physicalCounty:false,message});
 if(!Array.isArray(payload)||payload.length!==1)return review("Address not uniquely confirmed. Check the address or request staff review.");
 const x=obj(payload[0]),c=obj(x.components),m=obj(x.metadata),a=obj(x.analysis);
 if(str(c.state_abbreviation)!==expectedState||a.dpv_match_code!=="Y")return review("Address or unit number was not fully confirmed.");
 if(a.dpv_vacant!=="N")return review("Postal address exists; current deliverability needs review.");
 if(streetOnly&&(physicalBox.test(str(x.delivery_line_1))||a.dpv_cmra==="Y"||m.record_type==="P"||String(a.dpv_footnotes??"").match(/PB|F1|G1|RR/)))return review("A physical street address must be confirmed separately.");
 const county=str(m.county_name),fips=str(m.county_fips,5);
 // Geographic county requires enhanced mode and the configured license.
 if(!county||!/^\d{5}$/.test(fips))return review("Postal address confirmed; physical county could not be established.");
 return {status:"matched",county:county.replace(/\s+(County|Parish)$/i,""),countyFips:fips,physicalCounty:true,message:"Postal address matched; geographic county returned. Legal use of the address still requires confirmation."};
}
export function applicableFeeAddress(state:string,entity:string,answers:Record<string,unknown>):{field:string;address:Record<string,unknown>}|null{
 let field:string|undefined;
 if(state==="AZ")field=entity==="LLC"||answers.knownPlaceUsesAgent===true?"agentAddress":"knownPlaceAddress";
 if(state==="LA"&&entity==="Nonprofit")field="registeredOffice";
 if(state==="PA"&&entity!=="LLC"&&answers.registeredOfficeMethod==="Pennsylvania street address")field="registeredOfficeAddress";
 if(!field)return null;return {field,address:obj(answers[field])};
}

export type AddressSource = { label: string; address?: FilingAddress };

// Copy only complete address fields. Never transfer person data or verification status.
export function reusableAddresses(sources: AddressSource[], current?: FilingAddress, addressState?: string, streetOnly = false) {
  const seen = new Set<string>();
  const options: { label: string; address: FilingAddress }[] = [];
  for (const {label, address} of sources) {
    if (!address || address === current) continue;
    const street = address.street?.trim(), line2 = address.line2?.trim() || "";
    const city = address.city?.trim(), postalCode = address.postalCode?.trim();
    const country = normalizeCountry(address.country || "US");
    const state = country === "US" ? normalizeRegion(address.state || "") : address.state?.trim();
    if (!street || !city || !state || !postalCode) continue;
    if (streetOnly && physicalBox.test(street + " " + line2)) continue;
    if (addressState && (country !== "US" || state !== normalizeRegion(addressState))) continue;
    if (country === "US") {
      if (!US_REGIONS.some(([code]) => code === state) || !/^\d{5}(?:-\d{4})?$/.test(postalCode)) continue;
    } else if (!COUNTRIES.some(([code]) => code === country)) continue;
    const copy = {street, line2, city, state, postalCode, country};
    const key = JSON.stringify(copy).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    options.push({label, address: copy});
  }
  return options;
}

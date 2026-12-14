import { NextResponse } from "next/server";
import { getFormationRequirements,isFilingQuestionnaireReady } from "@/lib/formation-requirements";
export async function GET(request:Request){
 const params=new URL(request.url).searchParams;
 const jurisdiction=params.get("state")||"";
 const entity=params.get("entity")||"";
 const record=getFormationRequirements(jurisdiction,entity);
 if(!record)return NextResponse.json({error:"Unsupported jurisdiction or entity."},{status:400});
 const ready=isFilingQuestionnaireReady(jurisdiction,entity);
 return NextResponse.json({jurisdiction,entity,ready,intakeMode:record.intakeMode,filingDocument:ready?record.filingDocument:null,reviewedAt:record.reviewedAt,fields:ready?record.fields:[],additionalRequirements:ready?record.additionalRequirements:[],officialSources:record.officialSources});
}

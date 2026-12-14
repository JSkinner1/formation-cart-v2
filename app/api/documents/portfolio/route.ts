import {clientPortfolio,clientPortfolioArchive} from "@/lib/client-documents";
import {intakeError,intakeJson} from "@/lib/formation-cms";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=60;
export async function GET(request:Request){try{return new URL(request.url).searchParams.get("download")==="1"?await clientPortfolioArchive():intakeJson(await clientPortfolio());}catch(e){return intakeError(e);}}

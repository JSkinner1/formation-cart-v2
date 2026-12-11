import {getResourceCatalog,getResourceDownload} from "@/lib/resource-library";
import {intakeJson,intakeError} from "@/lib/formation-cms";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 try{
  const id=new URL(request.url).searchParams.get("id");
  if(id===null)return intakeJson(await getResourceCatalog());
  const resource=await getResourceDownload(id);
  return new Response(resource.body+"\n",{headers:{"Content-Type":"text/plain; charset=utf-8","Content-Disposition":'attachment; filename="form-flow-'+resource.id+'.md"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 }catch(e){return intakeError(e);}
}

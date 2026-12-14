type BodyFailure={ok:false;status:400|413};
export type JsonBodyResult={ok:true;value:unknown}|BodyFailure;
export type MultipartBodyResult={ok:true;value:FormData}|BodyFailure;
const MAX_JSON_BODY_BYTES=32*1024;
const MAX_PDF_FORM_BYTES=3*1024*1024+65536;
async function readBoundedBytes(request:Request,limit:number):Promise<{ok:true;value:Uint8Array<ArrayBuffer>}|BodyFailure>{
 const reader=request.body?.getReader();if(!reader)return {ok:false,status:400};
 const chunks:Uint8Array[]=[];let total=0;
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break;
   total+=value.byteLength;if(total>limit){try{await reader.cancel();}catch{}return {ok:false,status:413};}
   chunks.push(value);
  }
  const bytes=new Uint8Array(total);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  return {ok:true,value:bytes};
 }catch{return {ok:false,status:400};}finally{reader.releaseLock();}
}
export async function readJsonBody(request:Request,limit=MAX_JSON_BODY_BYTES):Promise<JsonBodyResult>{
 const result=await readBoundedBytes(request,Math.min(limit,MAX_JSON_BODY_BYTES));
 if(!result.ok)return result;
 try{return {ok:true,value:JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(result.value)) as unknown};}
 catch{return {ok:false,status:400};}
}
// Content-Length is only an early rejection hint; the actual streamed bytes are capped.
// Only single-valued form fields are accepted for these PDF workflows.
export async function readPdfFormBody(request:Request):Promise<MultipartBodyResult>{
 const length=Number(request.headers.get("content-length")??0),type=request.headers.get("content-type")??"";
 if(!Number.isSafeInteger(length)||length<=0||length>MAX_PDF_FORM_BYTES)return {ok:false,status:413};
 if(!/^multipart\/form-data\s*;/i.test(type)||type.length>512)return {ok:false,status:400};
 const bytes=await readBoundedBytes(request,MAX_PDF_FORM_BYTES);if(!bytes.ok)return bytes;
 try{
  const value=await new Response(bytes.value,{headers:{"Content-Type":type}}).formData();
  const keys=new Set<string>();
  for(const [key,v] of value.entries()){
   if(keys.has(key)||keys.size>=12||key.length>80||(typeof v==="string"&&v.length>4096))return {ok:false,status:400};
   keys.add(key);
  }
  return {ok:true,value};
 }catch{return {ok:false,status:400};}
}

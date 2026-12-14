// Small, bounded ZIP32 archive, store method. Original PDFs are not modified.
export type ArchiveEntry={name:string;bytes:Buffer};
const limit=3_800_000;
const table=Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i&1)?0xedb88320^(i>>>1):i>>>1;return i>>>0;});
function crc32(b:Buffer){let c=0xffffffff;for(const n of b)c=table[(c^n)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
export function portfolioZip(entries:ArchiveEntry[]){
 if(!entries.length||entries.length>30)throw Error("Invalid archive count");
 const local:Buffer[]=[],central:Buffer[]=[];let offset=0,centralSize=0;const seen=new Set<string>();
 for(const e of entries){
  if(!/^[A-Za-z0-9][A-Za-z0-9_ ./-]{0,179}$/.test(e.name)||e.name.split("/").some(p=>!p||p==="."||p==="..")||seen.has(e.name))throw Error("Invalid archive filename");
  seen.add(e.name);
  const n=Buffer.from(e.name),size=e.bytes.length,crc=crc32(e.bytes);
  if(size>limit||offset+size+30+n.length+centralSize+46+n.length+22>limit)throw Error("Archive too large");
  const l=Buffer.alloc(30);l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(20,4);l.writeUInt16LE(33,12);l.writeUInt32LE(crc,14);l.writeUInt32LE(size,18);l.writeUInt32LE(size,22);l.writeUInt16LE(n.length,26);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(33,14);c.writeUInt32LE(crc,16);c.writeUInt32LE(size,20);c.writeUInt32LE(size,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
  local.push(l,n,e.bytes);central.push(c,n);offset+=l.length+n.length+size;centralSize+=c.length+n.length;
 }
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(centralSize,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...local,...central,end]);
}

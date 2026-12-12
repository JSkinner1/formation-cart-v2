import {notFound} from "next/navigation";
import BuildingDemo from "./building-demo";
export const dynamic="force-dynamic";
export const metadata={title:"Business building design preview",robots:{index:false,follow:false}};
export default function DesignPreview(){if(process.env.VERCEL_ENV==="production")notFound();return <BuildingDemo/>;}

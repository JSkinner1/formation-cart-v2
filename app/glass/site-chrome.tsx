"use client";
import {publicWebsite} from "./phase7-site";
import type {ReactNode} from "react";
import {usePathname} from "next/navigation";
import AppearanceSwitch from "../appearance-switch";
import AccountAccess from "../account-access";
import BusinessAssistant from "../business-assistant";
export default function SiteChrome({children}:{children:ReactNode}){
 const path=usePathname();const root=path==="/"||path==="/website-studio"||path==="/admin/website-studio";
 if(root)return <>{children}</>;
 return <><AppearanceSwitch/><header className="ff-header"><a className="ff-wordmark" href={publicWebsite}>Skinner One</a><a className="ff-return" href={publicWebsite}>Return to website</a><a className="ff-return" href="/faq">Frequently asked questions</a><AccountAccess/></header>{children}<BusinessAssistant/></>;
}

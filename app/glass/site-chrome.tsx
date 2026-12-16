"use client";
import type {ReactNode} from "react";
import {usePathname} from "next/navigation";
import AppearanceSwitch from "../appearance-switch";
import AccountAccess from "../account-access";
import BusinessAssistant from "../business-assistant";
export default function SiteChrome({children}:{children:ReactNode}){
 const root=usePathname()==="/";
 if(root)return <>{children}</>;
 return <><AppearanceSwitch/><header className="ff-header"><a className="ff-wordmark" href="https://theskinnerenterpri.wixsite.com/form-flow">Skinner One</a><a className="ff-return" href="https://theskinnerenterpri.wixsite.com/form-flow">Return to website</a><a className="ff-return" href="/faq">Frequently asked questions</a><AccountAccess/></header>{children}<BusinessAssistant/></>;
}

import AuthScreen from "@/app/auth-screen";
import { policies } from "@/lib/member-auth";
import { readCheckoutHandoff } from "@/lib/checkout-handoff";
export const dynamic="force-dynamic";
export default async function Login(){const handoff=await readCheckoutHandoff();return <AuthScreen initial="login" policies={policies()} checkoutEmail={handoff?.email}/>;}

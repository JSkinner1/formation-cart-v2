import AuthScreen from "@/app/auth-screen";import {policies} from "@/lib/member-auth";
export const dynamic="force-dynamic";
export default function Login(){return <AuthScreen initial="login" policies={policies()}/>;}

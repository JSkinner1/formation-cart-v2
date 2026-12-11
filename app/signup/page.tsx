import AuthScreen from "@/app/auth-screen";import {policies} from "@/lib/member-auth";
export const dynamic="force-dynamic";
export default function Signup(){return <AuthScreen initial="register" policies={policies()}/>;}

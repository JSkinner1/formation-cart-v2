import type { Metadata } from "next";
import StaffSignIn from "./staff-sign-in";
import "./staff-login.css";

export const metadata: Metadata = {
  title: "Staff Portal | Form Flow",
  robots: { index: false, follow: false },
};

export default function StaffLoginPage() {
  return <main className="ff-staff-login">
    <aside className="ff-staff-editorial" aria-label="Form Flow operations">
      <div className="ff-staff-identity">
        <span className="ff-wordmark">Form Flow</span>
        <p className="ff-staff-kicker">Form Flow Operations</p>
      </div>
      <div className="ff-staff-art" aria-hidden="true">
        <span className="ff-staff-arch"/><span className="ff-staff-arch"/><span className="ff-staff-arch"/>
        <span className="ff-staff-diagonal"/><span className="ff-staff-diagonal"/>
        <span className="ff-staff-medallion"><span className="ff-staff-shield"><i/></span></span>
      </div>
      <div className="ff-staff-story">
        <h2>Behind every business.<br/><em>A stronger foundation.</em></h2>
        <p>Manage applications, oversee formations and deliver exceptional client experiences.</p>
      </div>
      <ul className="ff-staff-functions">
        <li>Filing management</li>
        <li>Client document delivery</li>
        <li>Business administration</li>
      </ul>
    </aside>
    <section className="ff-staff-auth" aria-labelledby="staff-title">
      <StaffSignIn />
    </section>
  </main>;
}

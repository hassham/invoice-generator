import type { Metadata } from "next";
import { SiteFooter } from "../components/landing/SiteFooter";
import { SiteHeader } from "../components/landing/SiteHeader";
import { LoggedOutPanel } from "./components/LoggedOutPanel";

export const metadata: Metadata = {
  title: "Logged Out",
  description: "You have logged out of Bevorly.",
  robots: { index: false, follow: false },
};

export default function LoggedOutPage() {
  return (
    <>
      <SiteHeader />
      <main>
        <LoggedOutPanel />
      </main>
      <SiteFooter />
    </>
  );
}

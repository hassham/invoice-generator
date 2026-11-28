import type { Metadata } from "next";
import { SiteFooter } from "../components/landing/SiteFooter";
import { SiteHeader } from "../components/landing/SiteHeader";
import { TemplatesGallery } from "./components/TemplatesGallery";
import { WorkspaceHeading } from "../components/ui/WorkspaceCollection";

const title = "Templates";
const description = "Browse invoice templates, preview them, and start a new invoice from one.";

export const metadata: Metadata = {
  title,
  description,
  alternates: {
    canonical: "/templates",
  },
};

export default function TemplatesPage() {
  return (
    <>
      <SiteHeader />
      <main className="workspace-main max-w-6xl">
        <WorkspaceHeading
          area="template"
          eyebrow="Workspace / Design"
          title="Templates"
          description="Preview a template, then use it to start a new invoice."
        />
        <TemplatesGallery />
      </main>
      <SiteFooter workspace />
    </>
  );
}

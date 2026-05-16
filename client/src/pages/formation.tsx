import React from "react";
import { Layout } from "@/components/layout";
import { FormationWizard } from "@/components/ui-custom/formation-wizard";
import { Breadcrumbs } from "@/components/ui-custom/breadcrumbs";

export default function Formation() {
  return (
    <Layout>
      <div className="bg-slate-50 dark:bg-slate-950 min-h-screen">
        <div className="max-w-4xl mx-auto px-4 pt-8">
          <Breadcrumbs items={[{ label: "Start a Business" }]} />
        </div>
        <FormationWizard />
      </div>
    </Layout>
  );
}

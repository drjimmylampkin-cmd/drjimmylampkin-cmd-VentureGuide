import React from "react";
import { Layout } from "@/components/layout";
import { FormationWizard } from "@/components/ui-custom/formation-wizard";

export default function Formation() {
  return (
    <Layout>
      <div className="bg-slate-50 min-h-screen">
        <FormationWizard />
      </div>
    </Layout>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { AxiomShell } from "@/components/admin/AxiomShell";
import { MainHomepage } from "@/components/admin/MainHomepage";
import { SYSTEM_HOME } from "@/lib/admin-homepages";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/admin/")({
  head: () => pageHead("Axiom · Main", "Administration homepage: find people and classes, and open every area of the school."),
  component: AdminHome,
});

/** The Main homepage everyone lands on. */
function AdminHome() {
  return <AxiomShell title={SYSTEM_HOME.title}><MainHomepage /></AxiomShell>;
}

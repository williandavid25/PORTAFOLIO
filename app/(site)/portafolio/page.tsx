import type { Metadata } from "next";
import PortfolioGrid from "@/components/site/PortfolioGrid";
import { getProjects } from "@/lib/data";
import { toCard } from "@/lib/cards";
import SectionTitle from "@/components/site/SectionTitle";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Portafolio",
  description: "Reels, comerciales, videos corporativos y motion graphics editados por DevWilly.",
};

export default async function PortfolioPage() {
  const projects = await getProjects();
  return (
    <section className="section" style={{ paddingTop: 150 }}>
      <div className="container">
        <div className="sec-head">
          <SectionTitle as="h1" main="Portafolio" script="todos mis trabajos" sub="Pasa el mouse (o desliza en el celular) y cada video empieza a reproducirse con sonido. Haz clic para verlo completo." />
        </div>
        <PortfolioGrid items={projects.map(toCard)} />
      </div>
    </section>
  );
}

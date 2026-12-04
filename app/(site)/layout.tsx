import MotionRoot from "@/components/motion/MotionRoot";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import WhatsAppFloat from "@/components/site/WhatsAppFloat";
import { getSite, getTestimonials } from "@/lib/data";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const [site, testimonials] = await Promise.all([getSite(), getTestimonials()]);
  return (
    <MotionRoot>
      <Nav name={site.name} role={site.role} hasCv={!!(site.cvPath || site.cvUrl)} hasTestimonials={testimonials.length > 0} />
      <main>{children}</main>
      <Footer site={site} />
      <WhatsAppFloat number={site.whatsapp} />
    </MotionRoot>
  );
}

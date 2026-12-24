import { OriginalHome } from "@/features/home/OriginalHome";
import { SiteFooter } from "@/features/home/SiteFooter";
import { SiteHeader } from "@/features/home/SiteHeader";

export default function HomePage() {
  return <OriginalHome header={<SiteHeader />} footer={<SiteFooter />} />;
}

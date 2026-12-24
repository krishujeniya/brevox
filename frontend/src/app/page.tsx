import { OriginalHome } from "@/features/home/OriginalHome";
import { HomeStage } from "@/features/home/HomeStage";
import { SiteFooter } from "@/features/home/SiteFooter";
import { SiteHeader } from "@/features/home/SiteHeader";

export default function HomePage() {
  return (
    <OriginalHome
      header={<SiteHeader />}
      stage={<HomeStage />}
      footer={<SiteFooter />}
    />
  );
}

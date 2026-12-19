import { SceneRail } from "@/components/SceneRail";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { HeroSection } from "@/features/hero/HeroSection";
import { InstallSection } from "@/features/install/InstallSection";
import { ModesSection } from "@/features/modes/ModesSection";
import { PipelineSection } from "@/features/pipeline/PipelineSection";
import { PrivacySection } from "@/features/privacy/PrivacySection";

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <SceneRail />
      <main id="main-content">
        <HeroSection />
        <PipelineSection />
        <ModesSection />
        <PrivacySection />
        <InstallSection />
      </main>
      <SiteFooter />
    </>
  );
}

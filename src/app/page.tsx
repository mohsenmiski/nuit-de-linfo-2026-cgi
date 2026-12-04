import IntroExperience from "@/components/intro/IntroExperience";
import Experience from "@/components/experience/Experience";

export default function Home() {
  return (
    <>
      <IntroExperience />
      <div id="museum-site">
        <Experience />
      </div>
    </>
  );
}

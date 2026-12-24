import { useNavigate } from "react-router";
import {
  Camera,
  Heart,
  Shirt,
  Sparkles,
  Wand2,
  Shield,
  Github,
} from "lucide-react";
import { Logo } from "../components/Logo";
export function LandingPage() {
  const navigate = useNavigate();
  const features = [
    {
      icon: Shirt,
      title: "Your wardrobe",
      copy: "Add text or locally processed clothing thumbnails. Review, edit and organize your garments.",
    },
    {
      icon: Wand2,
      title: "Outfit Studio",
      copy: "Generate and compare rule-based combinations with occasion, mood, color and weather context.",
    },
    {
      icon: Sparkles,
      title: "Conversational stylist",
      copy: "Ask for outfits and refinements; revisit locally stored chat sessions.",
    },
    {
      icon: Heart,
      title: "Save your favorites",
      copy: "Build collections and searchable history.",
    },
    {
      icon: Camera,
      title: "Private mirror",
      copy: "Enable a local camera preview only when you choose. No microphone or streaming.",
    },
    {
      icon: Shield,
      title: "Local-first",
      copy: "No account, subscription or cloud credential needed for the default experience.",
    },
  ];
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FAFAFC] via-[#F5F0FF] to-[#FFF5F7]">
      <nav className="sticky top-0 z-20 bg-white/80 border-b border-[#7C6CFF]/10 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto p-5 flex justify-between items-center">
          <Logo size="sm" />
          <button
            onClick={() => navigate("/app/dashboard")}
            className="rounded-full bg-white border border-[#7C6CFF]/20 px-5 py-2 text-sm"
          >
            Open local app
          </button>
        </div>
      </nav>
      <header className="max-w-5xl mx-auto py-24 px-6 text-center">
        <span className="inline-flex rounded-full bg-white px-4 py-2 text-xs font-semibold tracking-wide text-[#7C6CFF]">
          OPEN SOURCE · LOCAL FIRST
        </span>
        <h1
          className="mt-8 text-5xl md:text-7xl font-semibold bg-gradient-to-r from-[#7C6CFF] to-[#FF6B81] bg-clip-text text-transparent"
          style={{ fontFamily: "var(--font-dancing)" }}
        >
          Your wardrobe, reimagined.
        </h1>
        <p className="mt-6 text-xl text-gray-600 max-w-2xl mx-auto">
          OUTFYT helps you decide what to wear from the clothes you own.
          Organize your wardrobe, build a look, ask for styling guidance and
          save what works.
        </p>
        <div className="mt-10 flex justify-center flex-wrap gap-4">
          <button
            onClick={() => navigate("/onboarding")}
            className="rounded-full bg-gradient-to-r from-[#7C6CFF] to-[#FF6B81] text-white px-8 py-4 font-semibold"
          >
            Start Styling Now
          </button>
          <button
            onClick={() => navigate("/app/dashboard")}
            className="rounded-full bg-white border border-[#7C6CFF]/20 px-8 py-4"
          >
            Explore the app
          </button>
        </div>
      </header>
      <section className="max-w-6xl mx-auto grid md:grid-cols-3 gap-6 px-6 pb-20">
        {features.map(({ icon: Icon, title, copy }) => (
          <article
            key={title}
            className="rounded-3xl bg-white/85 border border-white p-7 shadow-lg"
          >
            <Icon className="w-8 h-8 text-[#7C6CFF] mb-4" />
            <h2 className="text-xl font-semibold mb-2">{title}</h2>
            <p className="text-sm text-gray-600 leading-relaxed">{copy}</p>
          </article>
        ))}
      </section>
      <footer className="text-center border-t border-[#7C6CFF]/10 bg-white/80 px-6 py-8 flex justify-center flex-wrap gap-6 text-sm">
        <button onClick={() => navigate("/privacy")}>Privacy</button>
        <button onClick={() => navigate("/terms")}>Project terms</button>
        <a
          href="https://github.com/VedrajSingh21/OUTFYT"
          className="inline-flex items-center gap-2"
        >
          <Github className="w-4 h-4" />
          Source code
        </a>
        <span>Local demo · use synthetic data</span>
      </footer>
    </div>
  );
}

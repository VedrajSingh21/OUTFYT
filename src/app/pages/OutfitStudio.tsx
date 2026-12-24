import { useState } from "react";
import { useNavigate } from "react-router";
import { useStyleSync } from "@/context/StyleSyncContext";
import {
  OutfitGenerateControls,
  type GenerateParams,
} from "../components/OutfitGenerateControls";
import { OutfitCard } from "../components/OutfitCard";
import { api, type Outfit } from "@/lib/api";
import { toast } from "sonner";
export function OutfitStudio() {
  const navigate = useNavigate();
  const {
    generateOutfits,
    loading,
    lastOutfits,
    savedLooks,
    refreshSaved,
    refreshWardrobe,
    weather,
    memory,
  } = useStyleSync();
  const [params, setParams] = useState<GenerateParams>({
    occasion: "Casual outing",
    mood: "Stylish",
    stylePreference: "Smart Casual",
    notes: "",
  });
  const [generated, setGenerated] = useState(false);
  const [compare, setCompare] = useState(false);
  async function generate(mode: "fresh" | "variation") {
    try {
      await generateOutfits({
        ...params,
        mood: params.mood.toLowerCase(),
        stylePreference: params.stylePreference
          .toLowerCase()
          .replace(/ /g, "-"),
        count: 3,
        mode,
      });
      setGenerated(true);
      setCompare(false);
    } catch (error) {
      toast.error((error as Error).message);
    }
  }
  async function save(outfit: Outfit) {
    try {
      await api.outfits.save(outfit);
      await Promise.all([refreshSaved(), refreshWardrobe()]);
      toast.success("Look saved");
    } catch (error) {
      toast.error((error as Error).message);
    }
  }
  return (
    <div className="p-6 md:p-8">
      <h1
        className="text-4xl bg-gradient-to-r from-[#7C6CFF] to-[#FF6B81] bg-clip-text text-transparent mb-2"
        style={{ fontFamily: "var(--font-dancing)" }}
      >
        Outfit Studio
      </h1>
      <p className="text-gray-500 mb-6">
        Create combinations from your wardrobe. Match scores are heuristic
        hints, not AI probabilities.
      </p>
      {weather && (
        <p className="mb-4 p-3 rounded-xl bg-white text-sm">
          {weather.location}: {weather.temp}°{weather.unit} · {weather.impact}
        </p>
      )}
      {memory?.repeatWarning && (
        <p className="mb-4 text-sm text-amber-700">{memory.repeatWarning}</p>
      )}
      <OutfitGenerateControls
        params={params}
        onChange={(patch) => setParams((p) => ({ ...p, ...patch }))}
        onGenerate={() => generate("fresh")}
        onVariation={() => generate("variation")}
        loading={loading}
      />
      {!lastOutfits.length && (
        <div className="p-8 bg-white border rounded-3xl text-center">
          <p>
            {generated
              ? "No compatible combination found. Check your active garment categories and blocked colors."
              : "Choose your occasion and generate a look."}
          </p>
          <button
            onClick={() => navigate("/app/wardrobe")}
            className="mt-4 text-[#7C6CFF] font-semibold"
          >
            Open Wardrobe
          </button>
        </div>
      )}
      {lastOutfits.length > 1 && (
        <button
          onClick={() => setCompare((x) => !x)}
          className="mb-4 px-4 py-2 rounded-xl border bg-white text-[#7C6CFF]"
        >
          {compare ? "Hide comparison" : "Compare first two looks"}
        </button>
      )}
      {compare && (
        <div className="grid grid-cols-2 gap-3 mb-5">
          {lastOutfits.slice(0, 2).map((o) => (
            <div key={o.id} className="p-4 border bg-white rounded-xl">
              <h3 className="font-bold">{o.name}</h3>
              <p className="text-sm mt-2">
                {o.sample
                  ? "Illustrative sample"
                  : `Weather ${o.weatherMatch}, mood ${o.moodMatch}, colors ${o.colorHarmony}`}
              </p>
              <p className="text-sm mt-2">{o.whyNot}</p>
            </div>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {lastOutfits.map((o, i) => (
          <OutfitCard
            key={o.id}
            outfit={o}
            index={i}
            saved={savedLooks.some((x) => x.sourceId === o.id)}
            onSave={() => save(o)}
          />
        ))}
      </div>
    </div>
  );
}

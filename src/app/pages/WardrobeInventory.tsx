import { useState } from "react";
import { Search, Plus, Shirt, Heart, Camera } from "lucide-react";
import { useStyleSync } from "@/context/StyleSyncContext";
import { api, type WardrobeItem, type ParsedWardrobeItem } from "@/lib/api";
import { WARDROBE_CATEGORIES } from "@/lib/wardrobeCategories";
import { makeThumbnail } from "@/lib/localImage";
import {
  WardrobeItemEditor,
  MergeDuplicatesButton,
} from "../components/WardrobeItemEditor";
import { toast } from "sonner";
const tabs = ["all", "favorites", "recent", "archived"];
export function WardrobeInventory() {
  const { wardrobe, refreshWardrobe } = useStyleSync();
  const [query, setQuery] = useState(""),
    [tab, setTab] = useState("all"),
    [category, setCategory] = useState("all"),
    [showAdd, setShowAdd] = useState(false),
    [manual, setManual] = useState(""),
    [preview, setPreview] = useState<ParsedWardrobeItem[]>([]),
    [editing, setEditing] = useState<WardrobeItem | null>(null),
    [busy, setBusy] = useState(false);
  const filtered = wardrobe.filter(
    (item) =>
      (tab === "archived" ? item.archived : !item.archived) &&
      (tab !== "favorites" || item.favorite) &&
      (tab !== "recent" || item.recentlyUsed) &&
      (category === "all" || item.category === category) &&
      `${item.name} ${item.color}`.toLowerCase().includes(query.toLowerCase()),
  );
  async function parse() {
    try {
      const result = await api.wardrobe.preview(manual);
      setPreview(result.items);
    } catch (error) {
      toast.error((error as Error).message);
    }
  }
  async function addPhoto(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      const imageUrl = await makeThumbnail(file);
      setPreview((p) => [
        ...p,
        {
          name: "Clothing photo",
          category: "other",
          color: "unspecified",
          imageUrl,
        },
      ]);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    setBusy(true);
    try {
      if (preview.length) await api.wardrobe.confirm(preview);
      else await api.wardrobe.addText(manual);
      setShowAdd(false);
      setManual("");
      setPreview([]);
      await refreshWardrobe();
      toast.success("Wardrobe updated");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function favorite(item: WardrobeItem) {
    try {
      await api.wardrobe.update(item.id, { favorite: !item.favorite });
      await refreshWardrobe();
    } catch {
      toast.error("Could not update favorite");
    }
  }
  function edit(i: number, patch: Partial<ParsedWardrobeItem>) {
    setPreview((p) =>
      p.map((item, j) => (i === j ? { ...item, ...patch } : item)),
    );
  }
  return (
    <div className="p-6 md:p-8">
      <div className="flex flex-wrap justify-between gap-4 mb-6">
        <div>
          <h1
            className="text-4xl bg-gradient-to-r from-[#7C6CFF] to-[#FF6B81] bg-clip-text text-transparent"
            style={{ fontFamily: "var(--font-dancing)" }}
          >
            Your Wardrobe
          </h1>
          <p className="text-sm text-gray-500 mt-2">
            {wardrobe.length} local entries · keyword-assisted categorization,
            reviewed by you
          </p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <MergeDuplicatesButton onMerged={refreshWardrobe} />
          <button
            onClick={() => setShowAdd(true)}
            className="px-5 py-3 rounded-2xl bg-gradient-to-r from-[#7C6CFF] to-[#FF6B81] text-white flex gap-2 items-center"
          >
            <Plus className="w-4 h-4" />
            Add Items
          </button>
        </div>
      </div>
      <label className="relative block mb-5">
        <Search className="absolute left-4 top-3.5 w-5 h-5 text-gray-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search wardrobe..."
          className="w-full pl-12 pr-4 py-3 rounded-2xl bg-white border border-[#7C6CFF]/15"
        />
      </label>
      <div className="flex flex-wrap gap-2 mb-4">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-full text-sm capitalize ${tab === t ? "bg-[#7C6CFF] text-white" : "bg-white border border-[#7C6CFF]/10"}`}
          >
            {t === "recent" ? "Recently used" : t}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 mb-6">
        {[{ id: "all", label: "All", emoji: "" }, ...WARDROBE_CATEGORIES].map(
          (c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className={`px-3 py-1.5 rounded-xl text-sm ${category === c.id ? "bg-[#7C6CFF]/15 text-[#7C6CFF]" : "bg-white"}`}
            >
              {c.emoji} {c.label}
            </button>
          ),
        )}
      </div>
      {filtered.length === 0 ? (
        <div className="p-10 rounded-3xl border border-dashed border-[#7C6CFF]/25 text-center bg-white">
          <Shirt className="mx-auto w-10 h-10 text-[#7C6CFF] mb-3" />
          <p>No garments match. Add clothes to start.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="p-4 rounded-2xl bg-white border border-[#7C6CFF]/10 shadow-sm relative"
            >
              <button
                aria-label={`Favorite ${item.name}`}
                onClick={() => favorite(item)}
                className="absolute top-3 right-3 z-10 p-2 bg-white rounded-full"
              >
                <Heart
                  className={`w-5 h-5 ${item.favorite ? "fill-[#FF6B81] text-[#FF6B81]" : "text-gray-400"}`}
                />
              </button>
              <button
                onClick={() => setEditing(item)}
                className="w-full text-left"
              >
                <div className="w-full aspect-[4/3] bg-gradient-to-br from-[#F5F0FF] to-[#FFF2F5] rounded-xl flex items-center justify-center overflow-hidden text-5xl mb-3">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    WARDROBE_CATEGORIES.find((c) => c.id === item.category)
                      ?.emoji || "👚"
                  )}
                </div>
                <h3 className="font-semibold break-words">{item.name}</h3>
                <p className="text-xs text-gray-500 capitalize mt-1">
                  {item.category} · {item.color}
                </p>
              </button>
            </article>
          ))}
        </div>
      )}
      {editing && (
        <WardrobeItemEditor
          item={editing}
          onClose={() => setEditing(null)}
          onUpdated={refreshWardrobe}
        />
      )}
      {showAdd && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add wardrobe items"
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
        >
          <div className="max-w-xl w-full max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-lg">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Add wardrobe items</h2>
              <button
                onClick={() => {
                  setShowAdd(false);
                  setPreview([]);
                  setManual("");
                }}
              >
                Close
              </button>
            </div>
            <textarea
              value={manual}
              onChange={(e) => {
                setManual(e.target.value);
                setPreview([]);
              }}
              placeholder="One per line: white sneakers, navy blazer..."
              className="w-full h-24 p-3 rounded-xl border border-gray-200"
            />
            <button
              onClick={parse}
              disabled={!manual.trim()}
              className="my-3 px-4 py-2 border rounded-xl text-[#7C6CFF] disabled:opacity-50"
            >
              Preview text categories
            </button>
            <label className="flex items-center gap-2 border rounded-xl p-3 text-sm">
              <Camera className="w-5 h-5" />
              Add a small clothing photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => addPhoto(e.target.files?.[0])}
                className="min-w-0 text-xs"
              />
            </label>
            <p className="text-xs text-gray-500 mt-2">
              The browser creates a small local thumbnail. Name and categorize
              it yourself; no image AI or cloud upload.
            </p>
            <div className="space-y-3 mt-4">
              {preview.map((item, i) => (
                <div key={i} className="rounded-xl border p-3 space-y-2">
                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt="Preview thumbnail"
                      className="w-20 h-20 object-cover rounded"
                    />
                  )}
                  <input
                    aria-label={`Item ${i + 1} name`}
                    value={item.name}
                    onChange={(e) => edit(i, { name: e.target.value })}
                    className="w-full p-2 border rounded"
                  />
                  <div className="flex gap-2">
                    <select
                      aria-label={`Item ${i + 1} category`}
                      value={item.category}
                      onChange={(e) => edit(i, { category: e.target.value })}
                      className="flex-1 p-2 border rounded"
                    >
                      {WARDROBE_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label={`Item ${i + 1} color`}
                      value={item.color}
                      onChange={(e) => edit(i, { color: e.target.value })}
                      className="w-1/3 p-2 border rounded"
                    />
                    <button
                      onClick={() =>
                        setPreview((p) => p.filter((_, j) => j !== i))
                      }
                      className="text-red-600 text-sm"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={confirm}
              disabled={busy || (!preview.length && !manual.trim())}
              className="mt-5 w-full rounded-2xl py-3 text-white bg-[#7C6CFF] disabled:opacity-50"
            >
              Confirm & Add
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

import { useNavigate } from "react-router";
export function TermsConditions() {
  const navigate = useNavigate();
  return (
    <main className="min-h-screen p-6 md:p-12 bg-[#FAFAFC]">
      <article className="max-w-3xl mx-auto bg-white rounded-3xl p-8 border border-[#7C6CFF]/10">
        <button onClick={() => navigate("/")} className="text-[#7C6CFF] mb-6">
          Back to OUTFYT
        </button>
        <h1 className="text-4xl font-semibold mb-6">Project terms</h1>
        <p className="text-gray-700 leading-relaxed">
          OUTFYT is an open-source local fashion-styling prototype distributed
          with its repository license. It is provided as-is. Recommendations and
          heuristic scores are suggestions, not guarantees. Use only synthetic
          test data, do not expose the unauthenticated local server publicly,
          and respect rights in any images you choose to import. Optional
          third-party providers have their own terms, quotas and costs. Before
          production use, implement and independently verify real
          authentication, authorization and data protection.
        </p>
      </article>
    </main>
  );
}

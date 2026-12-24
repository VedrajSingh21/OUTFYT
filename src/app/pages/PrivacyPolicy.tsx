import { useNavigate } from "react-router";
export function PrivacyPolicy() {
  const navigate = useNavigate();
  return (
    <main className="min-h-screen p-6 md:p-12 bg-[#FAFAFC]">
      <article className="max-w-3xl mx-auto bg-white rounded-3xl p-8 border border-[#7C6CFF]/10">
        <button onClick={() => navigate("/")} className="text-[#7C6CFF] mb-6">
          Back to OUTFYT
        </button>
        <h1 className="text-4xl font-semibold mb-6">Privacy & local data</h1>
        <p className="text-gray-700 leading-relaxed">
          OUTFYT stores a local profile, garment entries, small clothing
          thumbnails, outfit suggestions, chats and saved looks in an
          unencrypted local file. Do not place sensitive or real customer data
          in this prototype. It has one local user and is not a hosted service.
          The browser also stores limited UI state. Settings provides a
          confirmed reset. Camera preview is optional, local-only, and does not
          record, stream or request microphone access. No account is required.
          External Gemini and OpenWeatherMap integrations are disabled by
          default; if explicitly enabled, they send chat requests or location
          data to the selected provider under its terms. No claim of encryption,
          clinical assessment or AI face analysis is made.
        </p>
      </article>
    </main>
  );
}

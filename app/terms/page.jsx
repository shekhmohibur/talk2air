import LegalLayout from "@/components/LegalLayout";

export const metadata = {
  title: "Terms of Service — Talk2Air",
  description: "Terms and conditions for using Talk2Air 1-on-1 peer-to-peer voice and text chat.",
};

export default function TermsPage() {
  return (
    <LegalLayout title="Terms of Service" updatedDate="November 2026">
      <section className="space-y-2">
        <h2 className="text-lg font-bold text-white">1. Eligibility (18+ Only)</h2>
        <p>
          You must be at least 18 years old to use Talk2Air. By starting a voice or text session, you confirm that you
          meet the minimum age requirement in your jurisdiction.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-white">2. Acceptable Use</h2>
        <p>You agree not to use Talk2Air to:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Harass, threaten, hate-speech, or abuse other users.</li>
          <li>Transmit sexually explicit audio, spam links, or fraudulent promotions.</li>
          <li>Record, rebroadcast, or distribute another user&apos;s voice without explicit consent.</li>
          <li>Attempt to bypass IP blocks, rate limits, or matchmaking filters.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-white">3. Free & Premium Plans</h2>
        <p>
          Free users receive instant 1-on-1 voice + text chat, auto-generated usernames, and up to 3 preferred and 3
          excluded country filters. Premium subscribers unlock unlimited country filters, gender filtering, interest
          matching, and a profile badge.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-white">4. Disclaimer</h2>
        <p>
          Talk2Air is provided &ldquo;as is&rdquo; without warranties of uninterrupted availability. Because peer-to-peer
          connections occur directly between users, you are solely responsible for your interactions.
        </p>
      </section>
    </LegalLayout>
  );
}
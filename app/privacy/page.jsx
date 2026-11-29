import LegalLayout from "@/components/LegalLayout";

export const metadata = {
  title: "Privacy Policy — Talk2Air",
  description: "Learn how Talk2Air protects your peer-to-peer voice privacy, cookies, and Google AdSense disclosures.",
};

export default function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy" updatedDate="November 2026">
      <section className="space-y-2">
        <h2 className="text-lg font-bold text-white">1. Peer-to-Peer Voice & Chat Privacy</h2>
        <p>
          Talk2Air connects users 1-on-1 using encrypted WebRTC peer-to-peer (P2P) audio streams. Your voice audio
          travels directly between your browser and your matched partner&apos;s browser. We do not record, store, or
          monitor your live voice calls or ephemeral session messages on our servers.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-white">2. Information We Collect</h2>
        <ul className="list-disc pl-5 space-y-1 text-slate-300">
          <li>
            <strong>Guest & Account Identifiers:</strong> Auto-generated usernames, optional Gmail account addresses,
            saved friend usernames, and blocked user IDs stored locally or in your account profile.
          </li>
          <li>
            <strong>Approximate Region Detection:</strong> Your IP address is used momentarily to auto-detect your
            country code for matchmaking filters and is never sold to third parties.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-white">3. Google AdSense & Third-Party Cookies</h2>
        <p>
          We use Google AdSense to display advertisements. Google and its partners use cookies (including the DoubleClick
          cookie) to serve ads based on your prior visits to Talk2Air or other websites. You may opt out of personalized
          advertising by visiting{" "}
          <a
            href="https://www.google.com/settings/ads"
            target="_blank"
            rel="noreferrer"
            className="text-indigo-400 underline"
          >
            Google Ads Settings
          </a>
          .
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-white">4. Your Rights & Contact</h2>
        <p>
          You can clear your local session data anytime by clearing your browser storage. For privacy inquiries or
          account deletion requests, contact us at <strong>support@Talk2Air.top</strong> (replace with your domain email).
        </p>
      </section>
    </LegalLayout>
  );
}
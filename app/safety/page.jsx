import LegalLayout from "@/components/LegalLayout";

export const metadata = {
  title: "Community Safety & Contact — Talk2Air",
  description: "Safety guidelines, instant blocking tools, and support contact for Talk2Air.",
};

export default function SafetyPage() {
  return (
    <LegalLayout title="Community Guidelines & Safety" updatedDate="November 2026">
      <section className="space-y-2">
        <h2 className="text-lg font-bold text-white">1. Stay Anonymous & Protect Personal Info</h2>
        <p>
          Talk2Air assigns you a unique username automatically so you never need to reveal your real name, phone number,
          home address, or financial accounts to strangers.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-white">2. Instant One-Click Block & Next</h2>
        <p>
          If a conversation makes you uncomfortable, tap <strong>Next</strong> to skip immediately or tap{" "}
          <strong>Block</strong> to end the session and permanently prevent that user from matching with you again.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-white">3. Contact & Abuse Reporting</h2>
        <p>
          Need help with your account, Premium billing, or reporting severe abuse? Reach our moderation team at{" "}
          <strong>support@Talk2Air.top</strong> (update with your live domain email before submitting to AdSense).
        </p>
      </section>
    </LegalLayout>
  );
}
import React from 'react';
import { ArrowLeft, ShieldCheck, Lock, EyeOff, Radio, Smartphone, HelpCircle } from 'lucide-react';

export const PrivacyPolicy: React.FC = () => {
  return (
    <div className="min-h-screen bg-emerald-950 text-amber-50 p-4 md:p-8 font-sans">
      <div className="max-w-4xl mx-auto bg-emerald-900/80 border border-emerald-700/50 rounded-2xl p-6 md:p-10 shadow-2xl backdrop-blur-md">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-emerald-700/50 pb-6 mb-8">
          <div className="flex items-center space-x-3">
            <ShieldCheck className="w-8 h-8 text-amber-400" />
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-amber-100">Privacy Policy</h1>
              <p className="text-xs md:text-sm text-emerald-300">Quran with Verses Application</p>
            </div>
          </div>
          <a
            href="/"
            className="flex items-center space-x-2 px-4 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-amber-200 text-sm font-medium transition-colors border border-emerald-600/40"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to App</span>
          </a>
        </div>

        <div className="text-xs text-emerald-300 mb-6">
          Effective Date: September 25, 2026
        </div>

        {/* Content Sections */}
        <div className="space-y-8 text-sm md:text-base leading-relaxed text-emerald-100">

          <section className="bg-emerald-950/40 p-5 rounded-xl border border-emerald-800/60">
            <h2 className="text-lg font-semibold text-amber-300 flex items-center gap-2 mb-3">
              <Lock className="w-5 h-5 text-amber-400" />
              1. Overview & Commitment
            </h2>
            <p>
              Welcome to <strong>Quran with Verses</strong> (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;). We are committed to protecting your privacy and providing a peaceful, secure experience while listening to and reading the Holy Quran. This Privacy Policy explains our practices regarding user information.
            </p>
          </section>

          <section className="bg-emerald-950/40 p-5 rounded-xl border border-emerald-800/60">
            <h2 className="text-lg font-semibold text-amber-300 flex items-center gap-2 mb-3">
              <EyeOff className="w-5 h-5 text-amber-400" />
              2. Information We Collect (Zero Personal Data)
            </h2>
            <p className="mb-3">
              We respect your privacy. <strong>Quran with Verses does NOT collect, store, or transmit any personally identifiable information (PII).</strong>
            </p>
            <ul className="list-disc list-inside space-y-2 text-emerald-200 pl-2">
              <li><strong>No User Accounts:</strong> You do not need to register, log in, or provide any name, email address, or phone number to use the app.</li>
              <li><strong>No Tracking or Analytics:</strong> We do not track your reading or listening habits, nor do we run cross-site tracking scripts.</li>
              <li><strong>Local Preferences Only:</strong> Your selected reciter, theme mode (e.g. Mushaf, Dark, Light), volume level, and bookmark positions are stored locally on your device and never sent to remote servers.</li>
            </ul>
          </section>

          <section className="bg-emerald-950/40 p-5 rounded-xl border border-emerald-800/60">
            <h2 className="text-lg font-semibold text-amber-300 flex items-center gap-2 mb-3">
              <Radio className="w-5 h-5 text-amber-400" />
              3. Audio Streaming & Third-Party APIs
            </h2>
            <p>
              To stream audio recitations of Quran surahs and verses, the app connects directly to public Quran audio content delivery networks (such as EveryAyah and Quran.com APIs). These network requests fetch standard audio files (.mp3) and metadata. No personal data or user identifiers are included in these requests.
            </p>
          </section>

          <section className="bg-emerald-950/40 p-5 rounded-xl border border-emerald-800/60">
            <h2 className="text-lg font-semibold text-amber-300 flex items-center gap-2 mb-3">
              <Smartphone className="w-5 h-5 text-amber-400" />
              4. Device Permissions
            </h2>
            <p className="mb-2">The application requests only minimal standard device permissions:</p>
            <ul className="list-disc list-inside space-y-2 text-emerald-200 pl-2">
              <li><strong>Internet Access:</strong> Required to stream Quran recitation audio files.</li>
              <li><strong>Foreground Service / Media Playback:</strong> Required to allow background playback controls in your device notification center when the screen is off or the app is minimized.</li>
            </ul>
          </section>

          <section className="bg-emerald-950/40 p-5 rounded-xl border border-emerald-800/60">
            <h2 className="text-lg font-semibold text-amber-300 flex items-center gap-2 mb-3">
              <ShieldCheck className="w-5 h-5 text-amber-400" />
              5. Children&apos;s Privacy
            </h2>
            <p>
              Our application is safe for users of all ages, including children. Because we do not collect any personal information whatsoever, children can safely use Quran with Verses without privacy risks.
            </p>
          </section>

          <section className="bg-emerald-950/40 p-5 rounded-xl border border-emerald-800/60">
            <h2 className="text-lg font-semibold text-amber-300 flex items-center gap-2 mb-3">
              <HelpCircle className="w-5 h-5 text-amber-400" />
              6. Contact Us
            </h2>
            <p>
              If you have any questions, suggestions, or concerns regarding this Privacy Policy, please feel free to reach out to us:
            </p>
            <p className="mt-2 text-amber-300 font-mono text-sm">
              Email: support@quranwithverses.app
            </p>
          </section>

        </div>

        {/* Footer */}
        <div className="mt-10 pt-6 border-t border-emerald-800/60 text-center text-xs text-emerald-400">
          &copy; {new Date().getFullYear()} Quran with Verses. All rights reserved.
        </div>

      </div>
    </div>
  );
};

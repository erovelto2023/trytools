import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy and storage",
  description:
    "How Daily Word Guess stores word lists, daily results and guesses. Custom lists stay in your browser and are never uploaded.",
};

export default function WordGuessPrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-[10.5px] font-semibold tracking-[0.18em] text-brand-600 uppercase">
        Privacy
      </p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">
        Your words stay yours
      </h1>
      <p className="mt-3 text-[14px] leading-7 text-slate-600">
        Daily Word Guess does not need an account. It does not collect your custom lists, your
        guessed words or your email. This page explains the small amount of data the game does use.
      </p>

      <div className="article mt-8">
        <h2>Custom word lists</h2>
        <p>
          Lists are stored in the browser&apos;s local database (IndexedDB) on this device. They are
          not sent to a server, an AI service or a third party. Files you import are read in your
          browser, and the file itself is not uploaded.
        </p>
        <p>
          Anyone who uses the same browser profile may see your saved lists. Browser data can also be
          cleared by the browser or by you. Export any list you want to keep.
        </p>

        <h2>The daily puzzle</h2>
        <p>
          When you send a daily guess, this site sends that word and the puzzle date to the server.
          The server checks the word and returns the colours. It does not keep the guess after the
          request.
        </p>
        <p>
          The daily answer stays on the server until your round ends. The browser gets the answer
          only when you win or use all six tries. The server does not receive custom list words or
          custom round results.
        </p>

        <h2>What is saved in your browser</h2>
        <ul>
          <li>Your custom lists and their titles and descriptions.</li>
          <li>Today&apos;s or yesterday&apos;s unfinished daily round, so a refresh does not lose it.</li>
          <li>Your finished daily result for the current Eastern date.</li>
        </ul>
        <p>
          There are no accounts, no advertising profiles from this game, no fingerprinting and no
          third-party analytics for word or list content. A share is sent only when you press the
          share button.
        </p>

        <h2>Delete your data</h2>
        <ul>
          <li>Delete one list from My lists. Use Export first if you want a copy.</li>
          <li>Clear this site&apos;s data in your browser settings to remove every saved list and daily result.</li>
          <li>No server copy of a custom list exists, so there is nothing else to delete.</li>
        </ul>

        <h2>Files we accept</h2>
        <p>
          Only .txt and .csv files up to 1 MB are accepted. Other file types are rejected before they
          are read. CSV cells are treated as plain text; formulas and macros are never run.
        </p>

        <h2>Sharing</h2>
        <p>
          A daily result can be copied after the round ends. It contains the date, your pattern and
          the number of tries. It does not contain the answer. Nothing is shared automatically.
          Custom results do not have a share button in this version.
        </p>
      </div>

      <div className="mt-8 flex flex-wrap gap-2">
        <Link href="/word-guess/play/daily" className="btn-primary">
          Play the daily puzzle
        </Link>
        <Link href="/word-guess/lists" className="btn-secondary">
          Manage my lists
        </Link>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "How to play",
  description:
    "Rules for Daily Word Guess: six tries, five letters, green and yellow clues, Eastern daily puzzles, custom lists and keyboard controls.",
};

export default function HowToPlayPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-[10.5px] font-semibold tracking-[0.18em] text-brand-600 uppercase">
        Rules
      </p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">How to play</h1>
      <p className="mt-3 text-[14px] leading-7 text-slate-600">
        Find the hidden word in a set number of tries. Each guess must be a real word of the same
        length. After each guess, every letter tells you something.
      </p>

      <div className="article mt-8">
        <h2>The daily puzzle</h2>
        <ul>
          <li>One five-letter answer is selected for each Eastern calendar date.</li>
          <li>Every player gets the same answer on that date. Your local timezone does not change it.</li>
          <li>You have six tries. A guess that is not accepted does not use a try.</li>
          <li>
            The answer is checked on the server. It is sent to your browser only after you win or
            run out of tries, so it is not in the page source.
          </li>
          <li>
            The finished round is saved in this browser for that date. Reloading the page keeps your
            result and stops a second daily play.
          </li>
          <li>
            If your local date changes while a round is open, finish that Eastern puzzle. Its date stays
            on screen.
          </li>
        </ul>

        <h2>Where the words come from</h2>
        <p>
          Accepted daily guesses are checked against the five-letter ENABLE word list and a small
          original list of common words. ENABLE is a public-domain English dictionary compiled by
          Alan Beale and maintained by M. Cooper. It includes inflections and some rare words.
        </p>
        <p>
          The daily answers are a separate, smaller curated list. A word can be accepted as a guess
          without being a possible answer.
        </p>
        <p>
          <a
            href="https://github.com/dolph/dictionary/blob/694bf9529e986f9175dcbf5fe5875d111941b708/enable1.txt"
            target="_blank"
            rel="noopener noreferrer"
          >
            ENABLE word list source
          </a>
        </p>

        <h2>The clues</h2>
        <div className="not-prose my-5 grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <span className="grid h-9 w-9 place-items-center rounded-md border-2 border-[#16794a] bg-[#16794a] font-bold text-white">
              ✓
            </span>
            <p className="mt-2 text-[12.5px] font-semibold text-slate-900">Green</p>
            <p className="mt-0.5 text-[11.5px] leading-5 text-slate-600">
              Right letter, right place.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <span className="grid h-9 w-9 place-items-center rounded-md border-2 border-[#f2c94c] bg-[#f2c94c] font-bold text-[#1f2937]">
              ◆
            </span>
            <p className="mt-2 text-[12.5px] font-semibold text-slate-900">Yellow</p>
            <p className="mt-0.5 text-[11.5px] leading-5 text-slate-600">
              The letter is in the word, but in a different place.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <span className="grid h-9 w-9 place-items-center rounded-md border-2 border-[#5b6675] bg-[#5b6675] font-bold text-white">
              ·
            </span>
            <p className="mt-2 text-[12.5px] font-semibold text-slate-900">Gray</p>
            <p className="mt-0.5 text-[11.5px] leading-5 text-slate-600">
              No unused copy of that letter is left in the word.
            </p>
          </div>
        </div>
        <p>
          Repeated letters use the real count in the answer. If the answer has one E and your guess
          has two, only one E can be green or yellow.
        </p>

        <h2>Your own word lists</h2>
        <ul>
          <li>Paste words, type them, or import a .txt or .csv file.</li>
          <li>You choose one word length from the list and 4 to 10 tries.</li>
          <li>In a custom round, answers and guesses both come from the same list.</li>
          <li>Lists are private to this browser. Nothing is uploaded or used for AI training.</li>
          <li>
            A custom round does not change your daily result. You can play as many custom rounds as
            you like.
          </li>
        </ul>

        <h2>Keyboard</h2>
        <ul>
          <li>Type letters A–Z with your keyboard.</li>
          <li>Press Enter to send a word.</li>
          <li>Press Backspace to delete the last letter.</li>
          <li>Every on-screen key is a button and can be reached with Tab and Enter or Space.</li>
        </ul>

        <h2>Screen readers and colour vision</h2>
        <p>
          Each tile has a symbol and a text label, not just a colour. After a guess, the result is
          announced. The board has an accessible label for every row. No animation is needed to play.
        </p>
      </div>

      <div className="mt-8 flex flex-wrap gap-2">
        <Link href="/word-guess/play/daily" className="btn-primary">
          Play today&apos;s puzzle
        </Link>
        <Link href="/word-guess/play/custom" className="btn-secondary">
          Play with a word list
        </Link>
      </div>
    </div>
  );
}

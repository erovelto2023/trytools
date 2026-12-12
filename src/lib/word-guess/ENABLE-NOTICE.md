# ENABLE word list notice

`src/lib/word-guess/enable-guesses.mjs` contains five-letter words from the ENABLE word list.

- Source: [dolph/dictionary `enable1.txt`](https://github.com/dolph/dictionary/blob/694bf9529e986f9175dcbf5fe5875d111941b708/enable1.txt)
- Pinned commit: `694bf9529e986f9175dcbf5fe5875d111941b708`
- Retrieved: 2026-12-12
- Compiler: Alan Beale
- Package maintainer: M. Cooper
- License: public domain

The ENABLE package notice says (spelling corrected):

> The ENABLE package, maintained by M. Cooper <thegrendel@theriver.com>, is in the Public Domain:
>
> The ENABLE master word list, WORD.LST, is herewith formally released into the Public Domain.
> Anyone is free to use it or distribute it in any manner they see fit. No fee or registration is
> required for its use nor are "contributions" solicited (if you feel you absolutely must
> contribute something for your own peace of mind, the authors of the ENABLE list ask that you make
> a donation on their behalf to your favorite charity). This word list is our gift to the Scrabble
> community, as an alternate to "official" word lists. Game designers may feel free to incorporate
> the WORD.LST into their games. Please mention the source and credit us as originators of the list.
> Note that if you, as a game designer, use the WORD.LST in your product, you may still copyright
> and protect your product, but you may *not* legally copyright or in any way restrict
> redistribution of the WORD.LST portion of your product.

## Changes in this project

The generated data file (`.mjs` because it is a generated data module that both Next and the
Node test runner can load):

- keeps only entries of five A–Z letters;
- changes them to uppercase;
- removes duplicates;
- sorts the words;
- uses the list only for accepted daily guesses.

The daily answers are a separate, original curated list. The ENABLE list does not choose or rank
daily answers, and a word can be an accepted guess without being a possible daily answer.

The source file is pinned in `scripts/build-enable-guesses.mjs`. Rerun that script to rebuild the
data file from the same source. The ENABLE list is public domain, so the generated data file is
also free of copyright restrictions.

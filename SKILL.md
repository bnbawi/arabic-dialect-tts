---
name: arabic-dialect-tts
description: Make ElevenLabs speak real Arabic dialect (Saudi tested) instead of drifting into Modern Standard Arabic, and read ambiguous undiacritized words correctly (e.g. وعدوك read as وعدوّك). Uses a hidden context in `previous_text`, so it needs no audio cutting and no extra credits. Use for any Arabic voice-over, narration, ad, reel or video script generated with ElevenLabs, when a line sounds formal (فصحى), has tanween, or a word is misread.
---

# arabic-dialect-tts

ElevenLabs models (tested on `eleven_v4`) often read a colloquial Arabic line as فصحى, even when it is written in dialect. They also pick the most common reading of an undiacritized word, and they ignore diacritics (تشكيل).

The fix: before the line, give the model a short **hidden context** in `previous_text`. The model hears it as "what was said before" but does not speak it.
- No audio cutting.
- In our tests the hidden context was **not billed**: the `character-cost` header was the same as the line alone.

Full test log (11 rounds, about 1,270 credits): `research/results.md`.

## Step 1: read the script and flag lines (free, no API calls)

For every line, decide:

1. **Will it go formal?** Lines that are mostly nouns and adjectives with no dialect marker tend to go فصحى. Examples: «تشطيبات فاخرة، وإضاءة خطية مدفونة في السقف.» and «مساحات واسعة، وتصميم عصري يناسب العائلة.».
   - Lines with strong dialect words (وش، ترى، الحين، لين) are usually safe.
   - When in doubt, add the dialect context: it costs nothing.
2. **Does it contain an ambiguous word?** That is, a word that reads two ways without diacritics. The usual trap is a verb with a pronoun suffix that collides with a noun, for example وعدوك (they promised you) and وعدوّك (and your enemy).
   - Check `dictionary/ambiguous-words.md` first.
   - Then list any new suspects to the user.
3. **Does it contain digits?** Digits are read by فصحى rules («عشرون بالمئة»، «خمسة عشر») and drag the whole line formal. The hidden context does **not** fix them (failed 3/3).
   - Rewrite every number, percentage and date as **dialect words** before generating: `خصم 20%` → `خصم عشرين بالمية`. This worked 2/2.
   - **The spelling sets the dialect.** The model speaks the number exactly as spelled: «خمستعش» came out Kuwaiti/Emirati, not Saudi. Use the dialect's own spelling from `dictionary/numbers.md`.
4. **Is the phrasing itself فصحى?** Short lines built on a formal construction stay formal even with the context. Example: «البيت صار ملك لك» failed 3/3.
   - Reword with a dialect word, and keep the context: «البيت صار حقك، باسمك.» worked 2/2.
   - Lines already full of dialect words («اللي، الحين، بس، قبل لا») came out in dialect even without context (3/3).

## Step 2: write the hidden context

**Dialect context.** Use one short opener that is pure dialect, built as a call (نداء) plus an oath (قسم).

| Dialect | Context | Status |
|---|---|---|
| Saudi | `يا رجال والله،` | ✅ 9/9 (two voices, two sentences) |
| Egyptian, Levantine, other Gulf | see `dictionary/dialect-contexts.md` | ⚠️ untested: verify with a native speaker |

**Ambiguous word.** Append, at the **end** of the context, a form of the same verb that can only be read one way, then the word itself:

`يا رجال والله، وعدوني ووعدوك،` → then the line «وعدوك بفايدة قليلة، وبالعقد لقيتها ضعف.» ✅ 3/3

Rules learned the hard way:
- **The disambiguating word must come last, right before the line.** When the ambiguous word came first («وعدوك، يعني عطوك وعد،»), the model invented a third wrong reading.
- **Explaining the meaning does not work.** «عطوك وعد،» failed 6/6, spoken or hidden. Use the **same word**, primed by an unambiguous form of it.
- **Keep the dialect opener in front.** The word fix alone corrected the word, but the rest of the line went formal.
- **Words that also exist in فصحى fail as a dialect opener.** Both «والله،» alone and «يا شيخ،» failed.

## Step 3: generate

```bash
# one line
node scripts/speak.mjs --voice <VOICE_ID> --dialect saudi --text "<line>" --out out/s1.mp3
# with a custom context (ambiguous word)
node scripts/speak.mjs --voice <VOICE_ID> --context "يا رجال والله، وعدوني ووعدوك،" --text "<line>" --out out/s2.mp3
# many lines: [{ "id": "s1", "text": "...", "context": "..." }]
node scripts/speak.mjs --voice <VOICE_ID> --dialect saudi --batch lines.json --outdir out
# preview without spending credits
node scripts/speak.mjs --dry ...
```

- The API key comes from the environment variable `ELEVENLABS_API_KEY`. Never print it, write it to a file or commit it.
- Each run also saves `<id>.json` with character timings, which you can use for captions.
- **Save credits:**
  - Generate **one take** per line.
  - Only flagged lines get a context.
  - Regenerate a line only if the user hears a problem.
  - Show the `--dry` output and the expected cost before a big batch.

## Step 4: let the user check by ear

Ask the user to listen. A quick test anyone can do: **if you hear tanween** («بفايدةٍ قليلةٍ»), the line went formal. If the line went formal or a word was misread:

1. Regenerate once. Output varies between takes.
2. Try the spoken fallback: `--cut`.
   - The context is spoken, then trimmed using character timestamps (60 ms before the first letter of the line, plus a 20 ms fade-in).
   - It needs `ffmpeg` and costs the context characters.
3. Rephrase the line. For example, «وعدوك» becomes «قالوا لك». This costs nothing. Add the word to `dictionary/ambiguous-words.md`.

## Limits (be honest with the user)

- Tested only on: `eleven_v4`, two Saudi voices (both from the ElevenLabs voice library), Saudi dialect, and one ambiguous word.
- Output is non-deterministic: success rates are from small samples.
- Whether `previous_text` is billed is not documented by ElevenLabs. We observed it in December 2026; check the `character-cost` the script prints.

# Real Arabic dialect from ElevenLabs 🎙️

[العربية](README.md)

You write a line in colloquial Arabic, and ElevenLabs reads it as Modern Standard Arabic (فصحى). Or it misreads an undiacritized word: «وعدوك» ("they promised you") comes out as «وعدوّك» ("and your enemy").

This skill fixes both with a **hidden context**.
- **No audio cutting.**
- **No extra credits.** In our tests the context was not billed.

| | Before | After |
|---|---|---|
| «تشطيبات فاخرة، وإضاءة خطية مدفونة في السقف.» | Formal ([listen](examples/01-before-formal.mp3)) | Dialect ([listen](examples/01-after-dialect.mp3)) |
| «وعدوك بفايدة قليلة، وبالعقد لقيتها ضعف.» | Misread as «وعدوّك» ([listen](examples/02-before-misread.mp3)) | Correct, and in dialect ([listen](examples/02-after-fixed.mp3)) |

## How it works
ElevenLabs accepts `previous_text`: "the text that came before this request". The model is influenced by it but **does not speak it**.

1. **Dialect:** put a pure-dialect opener in it, such as `يا رجال والله،` ("man, I swear,"). The model treats the line as casual speech and keeps the dialect.
2. **Ambiguous word:** at the **end** of the context, add a form of the same verb that has only one reading, then the word itself: `يا رجال والله، وعدوني ووعدوك،`. «وعدوني» ("they promised me") can only be a verb. The model carries that reading into «وعدوك».

**Diacritics do not help:** `eleven_v4` ignores them. Explaining the meaning («عطوك وعد») did not help either.

## Usage
You need Node 18 or later, and your ElevenLabs key in `ELEVENLABS_API_KEY`.

```bash
node scripts/speak.mjs --voice <VOICE_ID> --dialect saudi --text "<line>" --out out/s1.mp3
node scripts/speak.mjs --voice <VOICE_ID> --context "يا رجال والله، وعدوني ووعدوك،" --text "<line>" --out out/s2.mp3
node scripts/speak.mjs --voice <VOICE_ID> --dialect saudi --batch lines.json --outdir out   # [{ "id", "text", "context"? }]
node scripts/speak.mjs --dry ...   # preview, no credits spent
```

Each clip also gets a `.json` file with character timings, which you can use for captions.

### As a Claude Code (or any agent) skill
Copy the folder to `~/.claude/skills/arabic-dialect-tts/`. [`SKILL.md`](SKILL.md) teaches the agent to:
1. Scan the script for free, before generating.
2. Flag lines likely to go formal, and ambiguous words.
3. Write the hidden context for each flagged line.

## Numbers and formal phrasing
The hidden context **cannot** fix these two cases:
- **Numbers:** spell them out as dialect words before generating. For example, «20%» becomes «عشرين بالمية».
  - Mind the spelling: the model says a number exactly as it is spelled. «خمستعش» came out Gulf, not Saudi.
  - See the [numbers table](dictionary/numbers.md).
- **Formal phrasing:** reword it with a dialect word. For example, «ملك لك» becomes «حقك».

The agent does both for free, before generating. For numbers and dates in Egyptian and MSA, see the companion project [arabic-voice-ready](https://github.com/a7aadly1987-hub/arabic-voice-ready).

## How to tell it went formal
**Listen for tanween** (e.g. «بفايدةٍ قليلةٍ»). If you hear it:
1. Regenerate once.
2. Try the spoken fallback, `--cut`. It speaks the context, then trims it using character timestamps. It needs `ffmpeg` and costs the context characters.
3. Reword the line, and add the word to the [dictionary](dictionary/ambiguous-words.md).

## What we tested
10 rounds, 74 clips, each judged by ear by a native Saudi speaker. Full log (in Arabic): [research/results.md](research/results.md).

| Method | Result |
|---|---|
| No context | formal, 5 of 5 |
| Hidden `يا رجال والله،` | dialect, **9 of 9** (2 voices, 2 sentences) |
| Hidden `يا رجال والله، وعدوني ووعدوك،` | correct word and dialect, **3 of 3** |
| Explaining the meaning (`عطوك وعد،`) | failed, 6 of 6 |
| Digits («خصم 20%»), with or without context | formal, 3 of 3 |
| Numbers spelled as dialect words («عشرين بالمية») + context | dialect, 2 of 2 |
| Formal phrasing («البيت صار ملك لك») + context | formal, 2 of 2 |
| Reworded («البيت صار حقك») + context | dialect, 2 of 2 |

**Limits:**
- `eleven_v4` only.
- Two Saudi voices.
- Saudi dialect only.
- One ambiguous word.
- Small samples.

ElevenLabs does not document whether `previous_text` is billed. The script prints `character-cost` so you can check.

## Contribute 🤝
- **Your dialect:** test openers for Egyptian, Levantine, Gulf, Iraqi or Maghrebi. Suggestions are in [dialect-contexts.md](dictionary/dialect-contexts.md). Report the success rate, for example "3 of 3".
- **Misread words:** add them to [ambiguous-words.md](dictionary/ambiguous-words.md) with the context that fixed them.
- **Other models or voices:** tell us what happened.

## Credits
Idea and experiments by [@bnbawi](https://github.com/bnbawi). It started while making Arabic voice-overs, when the model kept turning dialect into فصحى.

## License
MIT

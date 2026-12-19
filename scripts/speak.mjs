#!/usr/bin/env node
// arabic-dialect-tts: يطلّع عامية صحيحة من ElevenLabs بسياق مخفي (previous_text).
// Node 18+، بدون مكتبات. المفتاح من متغير البيئة ELEVENLABS_API_KEY.
//
// جملة وحدة:
//   node speak.mjs --voice <VOICE_ID> --text "تشطيبات فاخرة." --dialect saudi --out s1.mp3
//   node speak.mjs --voice <VOICE_ID> --text "وعدوك بفايدة قليلة." --context "يا رجال والله، وعدوني ووعدوك،" --out s2.mp3
// دفعة جمل (ملف JSON: [{ "id": "s1", "text": "...", "context": "..." }]):
//   node speak.mjs --voice <VOICE_ID> --batch lines.json --outdir out --dialect saudi
// خيارات:
//   --dialect saudi|none  سياق اللهجة الافتراضي لما ما تحدد --context (الافتراضي: none)
//   --model eleven_v4  --stability 0.5  --similarity 0.75  --seed <رقم>
//   --cut      حل احتياطي: يقول السياق بصوت ثم يقصه بتوقيت الحروف (يحتاج ffmpeg، ويكلّف أحرف السياق)
//   --dry      يعرض النص والسياق وعدد الأحرف بدون أي توليد
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";

// سياقات اللهجة المجرّبة. اللي مكتوب جنبه untested ما جرّبناه للحين، ومحتاج يتأكد منه أحد يتكلم اللهجة.
export const DIALECT_CONTEXT = {
  saudi: "يا رجال والله،", // نجح 9 من 9 (صوتين، جملتين) مع eleven_v4
  none: "",
};

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const opt = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : def;
};

const voice = opt("voice");
const model = opt("model", "eleven_v4");
const dialect = opt("dialect", "none");
const stability = Number(opt("stability", "0.5"));
const similarity = Number(opt("similarity", "0.75"));
const seed = opt("seed");
const cut = flag("cut");
const dry = flag("dry");
const PRE_ROLL = 0.06; // في وضع --cut نقص قبل أول حرف من الجملة بـ 60ms

if (!(dialect in DIALECT_CONTEXT)) die(`unknown --dialect "${dialect}" (known: ${Object.keys(DIALECT_CONTEXT).join(", ")})`);
if (!voice && !dry) die("--voice <VOICE_ID> is required");

let lines;
const batch = opt("batch");
if (batch) {
  lines = JSON.parse(await readFile(batch, "utf8"));
} else if (opt("text")) {
  lines = [{ id: path.basename(opt("out", "out.mp3"), ".mp3"), text: opt("text"), context: opt("context") }];
} else {
  die('give --text "<sentence>" or --batch <file.json>');
}
const outdir = opt("outdir", batch ? "out" : path.dirname(opt("out", "out.mp3")));
for (const l of lines) l.context = (l.context ?? DIALECT_CONTEXT[dialect]).trim();

let chars = 0;
for (const l of lines) {
  const billed = l.text.length + (cut && l.context ? l.context.length + 1 : 0);
  chars += billed;
  console.log(`${l.id} | text ${l.text.length} chars${l.context ? ` | context${cut ? " (spoken, cut)" : " (hidden)"}: ${l.context}` : ""}`);
}
console.log(`total billed text ≈ ${chars} chars${cut ? "" : " (hidden context was not billed in our eleven_v4 tests: check the character-cost below)"}`);
if (dry) process.exit(0);

const key = process.env.ELEVENLABS_API_KEY;
if (!key) die("set ELEVENLABS_API_KEY first");
await mkdir(outdir, { recursive: true });

for (const l of lines) {
  const out = batch || !opt("out") ? path.join(outdir, `${l.id}.mp3`) : opt("out");
  const settings = { model_id: model, voice_settings: { stability, similarity_boost: similarity }, ...(seed ? { seed: Number(seed) } : {}) };

  if (!cut) {
    const body = { text: l.text, ...settings, ...(l.context ? { previous_text: l.context } : {}) };
    // نفس نقطة الاتصال اللي جرّبناها، وتعطي توقيت الحروف (ينفع للترجمة على الشاشة)
    const res = await tts(`text-to-speech/${voice}/with-timestamps?output_format=mp3_44100_128`, body);
    const j = await res.json();
    await writeFile(out, Buffer.from(j.audio_base64, "base64"));
    await writeFile(out.replace(/\.mp3$/, ".json"), JSON.stringify({ text: l.text, context: l.context, ...j.alignment }));
    console.log(`saved ${out} | character-cost ${res.headers.get("character-cost") ?? "?"}`);
    continue;
  }

  // --cut: السياق ينقال فعلاً ثم ينقص بتوقيت الحروف
  if (!l.context) die(`${l.id}: --cut needs a context`);
  const text = `${l.context} ${l.text}`;
  const res = await tts(`text-to-speech/${voice}/with-timestamps?output_format=mp3_44100_128`, { text, ...settings });
  const j = await res.json();
  const a = j.alignment;
  let k = l.context.length;
  while (/\s/.test(a.characters[k])) k++;
  const start = a.character_start_times_seconds[k];
  const ctxEnd = a.character_end_times_seconds[l.context.length - 1] ?? 0;
  const at = Math.max(ctxEnd, start - PRE_ROLL);
  const raw = out.replace(/\.mp3$/, ".raw.mp3");
  await writeFile(raw, Buffer.from(j.audio_base64, "base64"));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", at.toFixed(3), "-i", raw, "-af", "afade=t=in:d=0.02", "-ar", "44100", "-b:a", "128k", out]);
  const shift = (arr) => arr.slice(k).map((x) => +(x - at).toFixed(3));
  await writeFile(out.replace(/\.mp3$/, ".json"), JSON.stringify({
    text: l.text, context: l.context, cutAt: at,
    characters: a.characters.slice(k), character_start_times_seconds: shift(a.character_start_times_seconds), character_end_times_seconds: shift(a.character_end_times_seconds),
  }));
  console.log(`saved ${out} | cut at ${at.toFixed(3)}s (gap ${Math.round((start - ctxEnd) * 1000)}ms) | character-cost ${res.headers.get("character-cost") ?? "?"}`);
}

async function tts(endpoint, body) {
  const res = await fetch(`https://api.elevenlabs.io/v1/${endpoint}`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) die(`HTTP ${res.status}: ${await res.text()}`);
  return res;
}

function die(msg) {
  console.error(msg);
  process.exit(1);
}

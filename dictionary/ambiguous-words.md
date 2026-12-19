# كلمات تنقرأ أكثر من قراءة | Ambiguous words

كلمات يقراها الموديل غلط إذا انكتبت بدون تشكيل. الموديل ما يهتم بالتشكيل، فالتشكيل ما يحلها.
لكل كلمة نكتب السياق المخفي اللي صحّح قراءتها، أو الصياغة البديلة إذا ما لقينا سياق يضبطها.

Words the model misreads without diacritics (and it ignores diacritics anyway). Each entry gives the hidden context that fixed it, or a rewording.

| الكلمة | القراءة الغلط | المقصود | السياق المخفي (previous_text) | بديل بدون كريدت | النتيجة | الموديل |
|---|---|---|---|---|---|---|
| وعدوك | وعدوّك (العدو)، عدّوك (التعدّي) | وعدوك (أعطوك وعد) | `يا رجال والله، وعدوني ووعدوك،` | قالوا لك | ✅ 3/3 | eleven_v4 |
| فاصلة | فاصلةً (فصحى) | فاصلة (رقم عشري) | لم يُجرَّب | فاصل | — | eleven_v4 |

## أضف كلمتك | Add yours
افتح Pull Request وأضف سطر في الجدول، واكتب كم مرة نجحت من كم، والموديل اللي جربت عليه، والصوت إذا تقدر.
Open a PR with: the word, wrong reading, intended reading, the context that worked, success count (e.g. 3/3), model and voice.

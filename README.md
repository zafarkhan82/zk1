# zk1

## Emojis

Emojis erscheinen in der Web-App einfarbig, flach und fett (in Textfarbe) statt bunt. Dafür liefert die App eine eigene
kleine Schrift aus: `expo-app/public/fonts/go4pro-emoji.woff2` (Noto Emoji Bold, SIL OFL, verdickt). Sie enthält nur die
Emojis, die im Code und in den Migrationen vorkommen. Wer neue Emojis einbaut, erzeugt sie neu:

    cd expo-app && pip install fonttools brotli skia-pathops && python3 scripts/emoji-font.py

Emojis ohne das Zeichen U+FE0F schreiben (sonst zeigt Chrome die bunte Variante).

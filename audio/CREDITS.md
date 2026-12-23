# What is ours, and what is not

Most of this game was made for it: the code, the textures, the creatures, the music and most sounds. The things below were **not** made by us, or belong to somebody else.

## Made by others

| What | Used for | By | License |
|---|---|---|---|
| [7 Eating Crunches](https://opengameart.org/content/7-eating-crunches) | Eating, and the crack in a big fall (`effects.mp3`) | StarNinjas | Public domain ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)) |
| [37 hits/punches](https://opengameart.org/content/37-hitspunches) | Hits, being hurt, falls (`effects.mp3`) | Independent.nu | Public domain (CC0) |
| [Baby Animals](https://opengameart.org/content/baby-animals-sounds-pack) | The moo of a cow, the squeal of a pig and the bleat of a sheep when they are hit (`animals.mp3`) | Put together by technopeasant from recordings on Freesound | Public domain (CC0) |
| Voices from [Fish Audio](https://fish.audio) | Everything that is spoken (`voice/`). The voice of the secret message is a community voice on Fish Audio | Fish Audio and its community | Made with their service |
| [Source Serif 4](https://github.com/adobe-fonts/source-serif) | The words in the film (`fonts/source-serif-600.woff2`) | Adobe | SIL Open Font License |
| Fredoka | Text in 2D worlds (`fonts/`) | The Fredoka Project Authors | SIL Open Font License |
| The Claude name and logo | The film after the credits | Anthropic | Trademarks of Anthropic, shown to thank Claude |

The recordings were trimmed, balanced and partly layered. `tools/animal_sounds.py` shows how the animals were cut.

## Not connected with

This is a fan-made game. It is **not** an official product of Anthropic, Mojang or Microsoft, and none of them made or approved it. It looks up to Minecraft, but contains no textures, sounds or music from it.

## Made for this game

- **`film.mp3`**, "Block by Block", the music of the film after the credits. Every note is worked out by `tools/film_music.js`.
- All other sounds are made by the game itself, in `js/audio-title.js`.

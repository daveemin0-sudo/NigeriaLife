# Building the animals

`public/models/animals/animals.bin` (shapes and movements) and `dog.webp`, `dog2.webp`, `cat.webp` (four coats each) are made here from the free models in `sources.tsv`.

1. Clone the three sources, at the commits in `sources.tsv`, into one folder: `animaJS`, `barry`, `fur-loop`. Nothing in them is run: `glb.mjs` only reads their `.glb` files.
2. `node tools/animals/bake.mjs <that folder> public/models/animals`
3. The coats: take the colour pictures out of the dogs' and the cat's `.glb` files, then `python3 tools/animals/coats.py <barry picture> <farm dog picture> <cat picture> public/models/animals` (needs Pillow and numpy).

- `simplify.mjs` makes a model thinner without tearing it where its picture is cut.
- `cat.mjs` works out the cat's walk, idle, sit and being held from its own skeleton (the source has none that fit).
- Movements are kept as the place of every joint at every moment (`poses`), read by the graphics chip, so a street full of animals is one draw for each kind (`src/world/animals/AnimalLibrary.ts`).

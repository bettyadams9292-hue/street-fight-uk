# Sloyd progress log

Shared by both sides; the rules and who makes which rows are in `docs/leeko_sloyd_prompt.md`. Change only your own rows.
Status is one of `in progress`, `approved`, `blocked`.

| # | Name | Status | Sloyd id or link | Rounds | Faults fixed | Size W x H x D | Triangles | Materials | Lowest score | Still unverified or imperfect |
|---|---|---|---|---|---|---|---|---|---|---|
| 63 | PitCottage | approved | **63 PitCottage v7** in the Agent chat `tftu1d0a`; picture `cbk82cun` | 7 | blank side walls (three stray windows removed), back door and window added, real brick and slate, ridge tiles, panelled door and fanlight, gable sliver, dent under the door, soft brick, old mortar streaks, open edges, winding and degenerate faces | 5.2 x 6.4 x 7.0 (Agent's report) | 8,038 | 3 | 9 | The Agent says faint streaks remain in the brick; none seen from about 2 m, but the viewer wouldn't stop at the arm's-length distance v6 was judged from. It counts 0 flipped faces, 0 degenerate, 0 open edges. Licence not shown on Agent copies. Export unverified |
| 126 | ShrubLaurel | in progress | Agent chat `xmmlz486`; picture `atggr3o2`, first model `todnxyfm` | 7, v8 running | crumpled shell, black core, neon colour, leaves lying flat, egg-shaped outline | 1.6 x 1.6 x 1.5 (Agent's report) | 3,000 (v6) | 1 | 8 (outline, v7) | v7: crown merged but the outline is a flat-topped square; v8 reshapes it to a rounded dome |
| 127 | ShrubHydrangea | in progress | picture `52cjgue9`, first model `axbfvjsa` | 0 | | | about 3,000 | 1 | not scored yet | same crumpled shell; waits for the laurel recipe |
| 131 | ShrubLavender | in progress | picture made | 0 | | | | | | |
| 132 | ShrubRose | in progress | picture made | 0 | | | | | | |
| 193 | PillarBoxRed | in progress | picture `lvmphr2o`, first model `qiurf11e` (Private), Agent chat `7w01fsq1` | 3, Retexture `plkuo4wj` running | melted body and rim, black patch on the cap, crumpled hood, yellow blob, floating slot, doubled lines | 0.5 x 1.65 x 0.5 (Agent's report) | 3,986 (v2) | 1 | 8 (texture, v2) | v2 has the right shape but plain paint; v3's painted wear looked fake, so v2 is being retextured; slot's left end and hood tips to check |

## What we've learned

- The plan runs **2 jobs at once, shared by both of us**. A third is refused, and the Agent has to be asked again.
- For real-looking brick and slate: get the shape right with the Agent first, then run **Retexture** (0 credits at 2K), then have the Agent copy the good brick and slate from the retextured model on to the clean one. Agent-drawn brick looks like pixels.
- Ask for the **whole wall** of brick as the texture, not a small tile, or the repeat shows.
- Sloyd's Studio light makes everything look paler than it is. Ask the Agent for the texture's average colour before asking for a darker one.
- Shrubs: picture to 3D at 3k triangles gives a crumpled closed shell, and a dark core shows through as a black egg. What works (laurel v4): no core at all, about 200 dark inner leaf sprays plus about 480 outer ones, one alpha-clipped texture, stems inside the bush and leaf tips sticking out 20 to 60 degrees off the surface, normals pointing outwards from the centre, dark-to-light vertex colour. Sprays laid flat look like a woven basket.
- An Agent chat can't set the licence, so set Private when the first model is generated.
- **Monthly allowance (checked 23 Dec 2026):** Sloyd's pricing page contradicts itself: the Plus card says 100 3D generations a month (picture to 3D and Retexture share it), while an FAQ says unlimited. Both of us share it, so plan for 100: get the picture right first, don't regenerate when the Agent can fix it, and build plants with the Agent alone (it's listed as unlimited).
- Plus includes commercial use in games. Reselling the models themselves isn't allowed on Plus.
- Leaves that look grey only from some angles are reflecting light: set roughness 1 and specular 0, don't recolour them.
- For small objects the picture-to-3D result has the right look but a melted shape: have the Agent rebuild the shape cleanly, then run Retexture on it for the paint and wear. Wear painted by the Agent looks fake, as its brick did.

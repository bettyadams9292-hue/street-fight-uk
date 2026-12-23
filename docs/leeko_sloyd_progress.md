# Sloyd progress log

Shared by both sides; the rules and who makes which rows are in `docs/leeko_sloyd_prompt.md`. Change only your own rows.
Status is one of `in progress`, `approved`, `blocked`.

| # | Name | Status | Sloyd id or link | Rounds | Faults fixed | Size W x H x D | Triangles | Materials | Lowest score | Still unverified or imperfect |
|---|---|---|---|---|---|---|---|---|---|---|
| 63 | PitCottage | in progress | picture `cbk82cun`, first model `fy9emuit`; v1 to v6 in the Agent chat `tftu1d0a` | 6 | blank side walls (three stray windows removed), back door and window added, real brick and slate, ridge tiles, panelled door and fanlight, gable sliver, dent under the door, soft brick and mortar, open edges | 5.2 x 6.4 x 7.0 (Agent's report) | 8,038 (v6) | 3 | 8 (texture, geometry) | v6: faint streaks of the old mortar inside some bricks close up; the Agent reports inconsistent winding and degenerate faces (they could vanish in Unity). v7 brief written in the chat, waiting for a job slot. Export unverified |
| 126 | ShrubLaurel | in progress | picture `atggr3o2`, first model `todnxyfm`; Agent chat `xmmlz486` | 1, v2 running | crumpled shell rebuilt as a dark core with leaf sprays | | | | v1 failed | v1 came out a shiny, near-black egg; v2 sets metallic 0, roughness 0.65, green leaves and bigger sprays |
| 127 | ShrubHydrangea | in progress | picture `52cjgue9`, first model `axbfvjsa` | 0 | | | about 3,000 | 1 | not scored yet | same crumpled shell; waits for the laurel recipe |
| 131 | ShrubLavender | in progress | picture made | 0 | | | | | | |
| 132 | ShrubRose | in progress | picture made | 0 | | | | | | |

## What we've learned

- The plan runs **2 jobs at once, shared by both of us**. A third is refused, and the Agent has to be asked again.
- For real-looking brick and slate: get the shape right with the Agent first, then run **Retexture** (0 credits at 2K), then have the Agent copy the good brick and slate from the retextured model on to the clean one. Agent-drawn brick looks like pixels.
- Ask for the **whole wall** of brick as the texture, not a small tile, or the repeat shows.
- Sloyd's Studio light makes everything look paler than it is. Ask the Agent for the texture's average colour before asking for a darker one.
- Shrubs: picture to 3D at 3k triangles gives a crumpled closed shell. Being tried: a dark core with about 350 curved leaf-spray cards.

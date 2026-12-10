---
description: Start a claymation project (3D world, tabletop game, single shot, side-scroller or clay board) from a claycore template
argument-hint: <folder> [world|tabletop|scene|game|board]
---

Start a claycore project.

1. Read `${CLAUDE_PLUGIN_ROOT}/skills/claycore/SKILL.md` and follow its method.
2. Take the folder from `$1` (default `clay-film`) and the template from `$2` (default `world`;
   `board` for a clay picture made on a white board). If the folder exists and is not empty,
   ask before writing into it.
3. Copy `${CLAUDE_PLUGIN_ROOT}/skills/claycore/assets/templates/<template>/` to the folder.
   Each template is self-contained (its `src/lib/`, or `src/board/` for `board`, holds the
   library).
4. Run `npm install` and `npm run build` there, render one frame, and look at it next to
   `${CLAUDE_PLUGIN_ROOT}/skills/claycore/assets/gallery/lighthouse.jpg` (or, for `board`, run
   `node tools/shot.mjs beach out/beach.jpg`). Report what you saw.

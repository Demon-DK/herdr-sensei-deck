# agents-spaces

Folders for the sidebar of the [Herdr](https://herdr.dev) desktop app, and what every agent in them is doing. Drag spaces into colored folders, fold the ones you're not working on, start new spaces right inside a folder, and let folders collect a project's spaces by themselves. Every space shows what its agents are doing, right under its name.

It's one mod of the [Sensei deck](../../README.md). The `Sensei` layout uses it for the whole sidebar. To install it, see the [root README](../../README.md#install). How it's built, in detail: [RECIPE.md](RECIPE.md).

![Agents spaces in the sidebar, with the agents of each space](images/preview.png)

- **Folders in the sidebar.** A folder has a name, a color and an icon, and folds away. A folded folder still shows when an agent in it is done or needs you.
- **Icons and colors that carry.** A folder's icon can be a website's favicon (`wbso.ai`), an image URL or file, or an emoji. Its color is one of the six, or a hex color of its own (**From icon** takes the color most of its icon is). Every space in a colored folder takes that color, its terminal or robot, and so do the icons of their agents in the Agents list: Claude's mark turns the folder's yellow. A grey folder leaves its spaces their own colors.
- **Agents under their space.** A space with an agent has a robot before its name, faded while it's idle. One with only a shell has a terminal, faded until you're in it. Folders are solid, so they stand out from the spaces in them.
  - A space with one agent shows, at the end of its row, how long the agent has been in its current state and its status: a ring while it works, a dot when it's done, a `!` when it needs you.
  - A space with more than one tab lists them under its name, and a chevron folds them away. A tab with an agent has a branch icon, its own name, time and status. A tab with only a shell has a prompt, so a tab stays in the list when you quit its agent.
  - A tab named after its program (`claude`, as scripts often name it) counts as unnamed, so it shows what the agent is working on.
- **Badges in the folded sidebar.** Folded to its rail, the sidebar ties a folder's spaces to it with a thin line in its color. It puts a badge on a space's icon, as a phone does on an app: a yellow play while an agent works, a red `!` when one needs you, a green check when one finished and you haven't looked yet. A folded folder or machine shows the most urgent badge of its spaces. Idle agents and connected machines show nothing. A machine that needs a login gets the `!`, and one that's away is faded.
- **Quiet spaces fall away.** In a space where nothing happened for five days, the text goes grey, but the icon keeps its color. This doesn't happen while an agent in it works or needs you. Its idle agent shows a snowflake instead of a ring. The session you're in stands out a step lighter, or its space when the session has no row of its own (one tab, or folded away). **Quiet spaces** under Settings › Look turns the greying off. A layout of your own gets that switch by copying the `quiet_spaces` option from `layouts/Sensei.json`.
- **Drag and drop.** Drop a space on a folder to file it, on a space to put it there and in that space's folder, or below the list to take it out. Drag folders to put them in order.
- **New spaces in a folder.**
  - A folder's **+** (or **New space here**) opens a space in the folder's start folder, already in the folder.
  - A space you make with Herdr's new-space keys (or the palette) goes right under the space you're in, in its folder, instead of at the bottom.
  - The **+** at the top of the list and on a machine's header still make one in no folder.
  - A space made with any of these **+** buttons is called `shell` until you rename it. Rename it to nothing, and it's called after the repo or folder it works in.
- **Smart folders.** A folder collects the spaces working in folders that match its rules: `wbso-ai` (a folder name anywhere), `~/code/client-*` (a path, `*` for one folder name). When several folders match, the most specific rule wins: with `~/projects` on one folder and `~/projects/client` on another, spaces in `~/projects/client` go to the second. What you drag yourself goes first.
- **Machines in a folder.** A folder on this computer can take in another machine too, with its header and its spaces. A rule that matches the machine's name (`vm-*`), or the folder one of its spaces works in, puts it there, so throwaway VMs for a project land in that project's folder by themselves. A machine's name is in the accent color with a line after it, so you can see where its spaces start.
- **One machine at a time.** The server button next to the folder button shows just one machine: this computer or another, with the machines under it. Those are the VMs it reaches through `hc-mirror-machines hop`, an ssh jump host, or its own libvirt network. The Agents list follows it, and the Spaces heading says which machine it shows. **All machines** shows everything again. The `agents-spaces.machines` command steps through the choices, for a key of your own.
- **Keys that follow the list.** Alt up and down (and Herdr's other next/previous space keys) go to the space above or below in the list as it shows, folders and all, past folded folders. Close the space you're in and you land on the one above it in the list.
- **The same everywhere.** Folders are saved in the home of the machine the spaces run on (`~/.config/herdr-agents-spaces.json`), so every screen that connects to that machine shows the same folders.
- **Everything Herdr's sidebar already does.** It's Herdr's own sidebar with folders added: worktrees under their repo, ahead/behind, a group per machine, colors, the right-click menus, and the Agents list, with rows as tall as the spaces' and ages that survive a restart of Herdr. Only the worktree items (New, Open and Remove worktree) are left out of a space's right-click menu.

![Editing a folder](images/edit.png)

Right-click a folder to color it, open a new space in it, edit it or delete it. **Edit folder…** sets its name, its icon, a color of its own, the folder new spaces start in (**Choose…** opens the system's folder picker), and the rules it collects spaces with.

An image icon is fetched once with `curl` and kept in `~/.config/herdr-app/data/agents-spaces/icons/`. A favicon.ico (or any other image that isn't an SVG or a PNG) is turned into a PNG by ImageMagick (`magick`), which also finds the color for **From icon**.

## Keys

The install scripts add the `layout:Sensei` section of [`layouts/Sensei.keys.json`](../../layouts/Sensei.keys.json) to `~/.config/herdr-app/keys.json`. Without it, `alt-up` and `alt-down` stay Herdr's own `space.prev` and `space.next`, which go by the order Herdr keeps the spaces in, not the order of the folders.

## Customising

### Without the Agents list

Spaces show their agents' status and times themselves, so you can hide the Agents list and give Spaces the whole sidebar. `Sensei` does this already.

```sh
herdr-app do layout.hide --id agents
```

`layout.show --id agents` brings it back. Only the Agents list shows an agent's helpers, pins and program icon. While it's hidden, Herdr's next/previous agent keys go down the Spaces list.

### The sidebar as a card

The sidebar can be a rounded card without the Spaces heading and the machine menu, as in `Sensei`. Put the sidebar's blocks in a column with the id `sidebar-card`, and point its top and foot at this mod too:

```json
{ "id": "sidebar", "type": "column", "size": { "px": 286 }, "min": 44, "max": 480, "resizable": false, "padding": [8, 6], "children": [
  { "id": "sidebar-card", "type": "column", "resizable": false, "background": "chrome", "radius": 11, "border": { "width": 1, "color": "border" }, "children": [
    { "id": "sidebar-top", "type": "block", "size": { "px": 43 }, "window_drag": true, "content": { "mod": "agents-spaces", "props": { "part": "top" } } },
    { "id": "spaces", "type": "block", "min": 90, "content": { "mod": "agents-spaces", "props": { "part": "spaces", "heading": false } } },
    { "id": "sidebar-footer", "type": "block", "size": { "px": 32 }, "content": { "mod": "agents-spaces", "props": { "part": "foot", "machines": false } } }
  ] }
] }
```

`"heading": false` leaves out the Spaces heading. It comes back when it's needed: when there's only this computer (no machine header has a **+** then), and while the machine filter is on. `"machines": false` leaves only the settings gear at the bottom. Each prop works without the card too.

### Your own layout

In a layout of your own built on Herdr's `main`, point the Spaces and Agents blocks of the sidebar at this mod:

```json
{ "id": "spaces", "type": "block", "size": { "weight": 1 }, "min": 90, "content": { "mod": "agents-spaces", "props": { "part": "spaces" } } },
{ "id": "agents", "type": "block", "size": { "weight": 1 }, "min": 90, "content": { "mod": "agents-spaces", "props": { "part": "agents" } } }
```

Then give `keys.json` the same keys in a section named after that layout, `layout:<name>`.

## How folders are kept

Each machine's folders live in `~/.config/herdr-agents-spaces.json` in that machine's home. The file holds the folders in order (name, color, start folder, rules, folded) and which space went in which folder, by the id that machine knows the space by. A change shows at once and is written to the machine right away. Changes from another screen come in within 15 seconds.

When each agent last changed what it was doing is kept in the mod's own storage. So the ages in the Agents list, and which spaces have gone quiet, survive a restart of Herdr.

### Coming from `space-folders`

This mod used to be called `space-folders`. On a machine that ran that mod, the folders are read from the old `~/.config/herdr-space-folders.json` until the first change writes the new file. The old file is left as it was. Agents' ages are taken from `~/.config/herdr-app/data/space-folders/` once. Folder icons are fetched again. Any keys bound to `space-folders.*` commands need to become `agents-spaces.*`. The install scripts write the `layout:Sensei` section for you.

## Credits and license

See [CREDITS.md](CREDITS.md). The mod's code is under the MIT license in [LICENSE-jankeesvw](LICENSE-jankeesvw), and the parts that came from Herdr are under the Apache License 2.0 in [`mods/agents-spaces/LICENSE-APACHE`](../../mods/agents-spaces/LICENSE-APACHE).

# SeaWhale Hybrid Workspace Update

This full project package includes the Hybrid Workspace update in `src/pages/VideoEditorPage.tsx`.

## Workspace behavior

- Keeps the editor's main zones in a predictable layout: tool rail, docked asset browser, central preview, inspector, and bottom timeline.
- Allows the asset browser and inspector widths to be resized within safe bounds.
- Allows the preview/timeline split to be resized with the horizontal divider.
- Supports collapsing and restoring the asset browser and inspector.
- Includes Balanced, Preview Focus, and Timeline Focus workspace presets.
- Persists panel dimensions and collapsed states in browser local storage.
- Supports keyboard adjustment and double-click reset for the timeline divider.

## Notes

- This is a UI workspace layout improvement. It does not itself implement new editing/rendering capabilities.
- Full browser/device interaction testing remains necessary in the user's environment.
- If replacing an existing project, make a backup first. This package is a complete source snapshot, not a patch-only archive.

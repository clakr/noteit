# Image dialog (2026-12-28)

[#155](https://github.com/clakr/noteit/issues/155), PR #157, merged as `clakr/noteit@11d36db`; the position moved below the image in PR #158, merged as `clakr/noteit@81f7dc3`; the header bar came in PR #159, merged as `clakr/noteit@4c64b78`, deployed to prod on 2026-12-28 from `clakr/noteit@fe78e54`. Web only: clicking an image on a note or a reference opens it in a dialog.

## Built
- **Dialog:** `packages/web/src/components/ui/dialog.tsx`, from `shadcn add dialog` with the project's preset, on `@ui-sdk/react/dialog` like `sheet.tsx`, with `z-50` added as in `sheet.tsx`.
- **Thumbnails** stay links to the original, labelled "View <file name>". Only a plain primary click opens the dialog; modifier and middle clicks fall through to the link.
- **Navigation** is per note or per reference: chevron buttons and ←/→, no wrap-around, the buttons disabled at the ends and hidden for a single image.
- **Look:** a card with a header bar: the file name on the left, and "Open original" (tabler `external-link`, with a tooltip) and Close as ghost icon buttons on the right, Close last. Thin lines sit under the header and above the position, and the image sits on a slightly darker panel. This was the owner's pick from four local-dev variants, after a survey of lightboxes, file viewers and design systems; a full-screen dark viewer was the other common pattern. Esc closes.
- **Position:** "1 / 2", small and muted, centred below the image (the owner's pick, after a survey of other viewers and four local-dev variants). Screen readers hear "Image 1 of 2" through a polite live region. Hidden for a single image, like previous and next.
- PDFs stay plain links.

## Judgement calls
- **Tabler icons**, not lucide: `components.json` sets `iconLibrary: "tabler"` and lucide isn't installed.
- **Sizing:** the content is `w-max`, capped at `100vw - 2rem`, and the image shrinks between the buttons (`min-w-0`). `w-fit` capped it at half the screen, because the dialog is placed with `left: 50%`.
- **Focus** starts on the dialog itself (`initialFocus="content"`), so the "Open original" tooltip doesn't show on open. With the last image's Next disabled, focus stays in the dialog and the arrow keys keep working (checked in a browser).
- **Closing:** the last image stays rendered until `onOpenChangeComplete`, so the close animation plays. If a refresh removes the shown image, the dialog closes.

## Tests
- `packages/web/test/app.test.tsx`, `describe("image dialog")`: opening, the title, the position and "Open original"; previous, next and the arrow keys without wrapping; a single image; Esc; Ctrl/Cmd-clicks left to the link; closing when a refresh removes the image. A references test covers a reference's images.
- Layout and focus were checked in local dev at 984px and 375px.

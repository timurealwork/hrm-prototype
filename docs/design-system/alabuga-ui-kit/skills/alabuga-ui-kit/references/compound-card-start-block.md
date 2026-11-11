# Card and StartBlock composition

Use this pattern for custom cards and section headers with search or actions. Resolve the installed package channel as described in [SKILL.md](../SKILL.md), then check its `.d.ts`: older releases may not expose these compound members. Imports come from the package root. Reuse the application's existing provider, CSS entry, layout and scroll container.

## Card

Use `Card` for a content surface. Its root accepts `size`, `variant`, `padding`, `hoverable`, `className`, `style`, HTML attributes and a div ref.

| Member            | Purpose                                       | Props                             |
| ----------------- | --------------------------------------------- | --------------------------------- |
| `Card.Header`     | Header row                                    | `CardSectionProps` and div ref    |
| `Card.HeaderText` | Flexible column for title and subtitle        | `CardSectionProps` and div ref    |
| `Card.Title`      | Title with size-dependent typography          | `CardTitleProps` (`TextProps`)    |
| `Card.Subtitle`   | Secondary text with size-dependent typography | `CardSubtitleProps` (`TextProps`) |
| `Card.Actions`    | Actions aligned to the right                  | `CardSectionProps` and div ref    |
| `Card.Content`    | Arbitrary body content                        | `CardSectionProps` and div ref    |
| `Card.Footer`     | Wrapping row for metadata or actions          | `CardSectionProps` and div ref    |

Compose `Header` with `HeaderText` and `Actions`; place `Title` and `Subtitle` in `HeaderText`. Put arbitrary kit components in `Content` or `Footer`. Sections accept `children`, `className`, `style` and HTML attributes. Their JSX order is preserved, and repeated sections are allowed. Direct compound children receive vertical spacing; arbitrary wrappers can set their own layout.

`Title` and `Subtitle` use the nearest Card's size, including inside nested cards:

| Size      | Title                      | Subtitle                 |
| --------- | -------------------------- | ------------------------ |
| `Size.Md` | `TextVariant.H2`, bold     | `TextVariant.B1`, medium |
| `Size.Sm` | `TextVariant.H3`, bold     | `TextVariant.B1`, medium |
| `Size.Xs` | `TextVariant.B1`, semibold | `TextVariant.B2`, medium |

Set `as` for heading semantics. Explicit `variant`, `weight`, `color`, `shade`, `className` and `style` override defaults. These two members follow Text's API, not the div-section API. Use ordinary `Text` inside a section when automatic title typography is unnecessary.

The shorthand `title`, `subtitle`, `titleProps`, `subtitleProps` and `actionSlot` remains supported. It renders a header before `children`; do not specify that same header again through `Card.Header`. Existing plain children keep their layout when no compound sections are used.

Use [ProjectCard.tsx](examples/compound-surfaces/ProjectCard.tsx) as a complete composition with an application-owned action callback.

## StartBlock

Use `StartBlock` for the beginning of a section: title, search, actions and navigation. It uses Card's surface, size and padding.

| Member               | Purpose                                     |
| -------------------- | ------------------------------------------- |
| `StartBlock.Header`  | Heading and optional header actions         |
| `StartBlock.Toolbar` | Wrapping row of search and actions          |
| `StartBlock.Search`  | Flexible search area                        |
| `StartBlock.Actions` | Right-aligned actions                       |
| `StartBlock.Tabs`    | Wrapping row for tabs or arbitrary elements |
| `StartBlock.Content` | Optional content inside the block           |

All members accept `StartBlockSectionProps` and a div ref. Use normal `Text`, `SearchAutocomplete`, `Button`, `Tab` or other kit components inside them. The search uses the fixed Xs SearchAutocomplete; a found/total counter can go in `suffix`. Filter buttons use `iconOnly={Funnel}`, `Color.Secondary` and `Type.Flat`. Card.Actions buttons also use Secondary/Flat; Popover menu entries use ListItem. There is no `StartBlock.Title`. `Header` does not set typography: pass `TextVariant.H1` and a weight explicitly when needed. Search state, tab selection, keyboard behavior and action callbacks belong to the application.

Order and omit sections in JSX. If search and actions are both conditional, conditionally render the whole `Toolbar` too; a parent cannot infer whether an arbitrary child component will return null. Known empty values (`null`, `false`, empty arrays and empty fragments) render no section.

The older `searchSlot`, `actionsSlot` and `tabsSlot` remain supported and render before `children`. `actionSlot` belongs to the shorthand header beside `title`; `actionsSlot` is beside the search. Prefer one composition style within a block.

## Sticky layout and elevation

- `sticky` defaults to false. Enable it to pin the block inside its nearest scroll container, or the viewport when there is no inner scroll container.
- `stickyOffset` is a pixel offset inside that scrollport and defaults to zero. In AppLayout, the external header is already outside the scrolling `main`; do not add its height again.
- With `elevated` omitted, `sticky` enables `shadow-header` after scrolling has started and the block reaches its pinned position. The shadow disappears on returning before that point.
- `elevated={true}` or `elevated={false}` explicitly controls the shadow, independently of sticky. Use this when the application's layout already owns overlap state.
- Keep StartBlock and the scrolling list as siblings in the same long-lived content container. A short wrapper around StartBlock alone limits its sticky travel. Ancestor overflow establishes the scrollport.
- Sticky StartBlock masks the rounded corners with the page background inside the library, so cards underneath do not show through. Preserve its radius and elevation; do not add page-level clipping or a second scroll container.
- The list that travels underneath is outside StartBlock. `StartBlock.Content` stays inside the pinned block.

Use [ProjectsSection.tsx](examples/compound-surfaces/ProjectsSection.tsx) as page content inside the existing shared AppLayout. It deliberately does not create another app shell. For primary Table pages, keep the Table's built-in toolbar unless the product explicitly needs a separate section header.

For a complete card-list page with search, category tabs, a filter, nested cards, creation and details, use [the StartBlock card page pattern](start-block-card-page.md). Its runnable source is integrated with the shared layout example so a project can start with both a table page and a card page. The smaller compound-surface examples above remain useful for composing individual components with application-owned callbacks.

## Verification

Check optional headers, actions and content; custom ordering; narrow containers; nested Card sizes; explicit Text overrides; and both themes. For sticky layouts, verify the actual scroll container, an offset, returning to the top, content before the block, and explicit `elevated` control. Keep existing shorthand usages working.

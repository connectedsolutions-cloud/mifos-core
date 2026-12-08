# Surfaces, borders, shapes, tables, and spacing

How Mifos screens draw boxes: which background, which border, which corner
radius, how tables sit inside them, and how far apart they are. Surface and
shape tokens live in
`src/assets/styles/_shape.scss` and are loaded globally through `_helper.scss`.

## Principle

Shape is constant; colour carries meaning. Every container on a page uses the
same radius and border weight. A section stands out by switching to the
emphasis surface (a colour nudge), never by getting rounder corners, a thicker
border, or a shadow.

## Surfaces

| Surface      | Background                                                | Border                                             | Text                                         | Use                                                                                             |
| ------------ | --------------------------------------------------------- | -------------------------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Default      | `--mifosx-surface-default` (`#fff`)                       | 1px `--mifosx-surface-default-border` (`#e0e0e0`)  | Normal                                       | Panels, cards, action bars, list rows, table wrappers                                           |
| Emphasis     | `--mifosx-surface-emphasis` (`#e8f2fa`)                   | 1px `--mifosx-surface-emphasis-border` (`#c3d9ec`) | `--mifosx-surface-emphasis-text` (`#0b4f80`) | The one figure the user must read before acting: net disbursal, cash to deliver, totals summary |
| Header       | `--mifosx-header-surface` (`#e4eef6`)                     | None                                               | `#505050`                                    | Account and profile headers only (see `CARD_HEADER_STYLING_GUIDE.md`)                           |
| Status alert | Semantic tint (for example `rgb(255 235 238)` for errors) | None                                               | Matching dark tone                           | Inline errors and warnings                                                                      |

Rules:

- Use at most one emphasis surface per view, or one per independent task.
  Several emphasis boxes compete with each other and stop being emphasis.
- Borders are always 1px solid. Do not use 2px borders, coloured left bars, or
  shadows to mark importance on a container.
- Do not nest a bordered surface directly inside another bordered surface.
  Inner groupings use spacing, dividers, or headings instead.

## Shapes

| Token                       | Value | Use                                                                                  |
| --------------------------- | ----- | ------------------------------------------------------------------------------------ |
| `--mifosx-radius-container` | 8px   | Every box: panels, cards, sections, rows, alerts, emphasis summaries, table wrappers |
| `--mifosx-radius-mark`      | 2px   | Tiny indicators such as legend swatches                                              |
| `--mifosx-radius-pill`      | 999px | Status chips and count badges                                                        |
| `--mifosx-radius-round`     | 50%   | Avatars, icon buttons, stepper dots                                                  |

Angular Material components (buttons, form fields, dialogs, menus) keep their
own theme shapes; do not override them per component.

## Tables

A data table is content inside a default surface, not a surface of its own.

- Wrap the table in a default-surface container with
  `border-radius: var(--mifosx-radius-container)` and `overflow: hidden` so
  the header row follows the rounded corners.
- Set `border: 0` on the table itself. The global `body table` rule in
  `_border.scss` otherwise draws a second outline inside the wrapper.
- Header row: `--mifosx-table-header-surface` (`#f5f5f5`) background,
  `--mifosx-table-header-text` (`#757575`), 12px, weight 500.
- Rows: white background, 1px `--mifosx-table-divider` (`#e0e0e0`) between
  rows (for Material tables, set `--mat-table-row-item-outline-color`). No
  zebra striping in data tables.
- Row state is a full-row tint, for example `--mifosx-row-positive` for
  "everyone approved". Pair it with a legend whose swatch uses the same token.
- Money and counts: right aligned with `font-variant-numeric: tabular-nums`.
- Two-column key/value tables (label left, value right) keep the existing
  global style in `_background.scss`: no outer border, divider per row.

The global zebra rule in `_background.scss`
(`body table tbody tr:nth-child(even)`) outranks plain component classes. A
component that needs white rows or state tints must set row backgrounds with a
nested selector such as `.loan-table .mat-mdc-row`, as
`edit-sesion-comite.component.scss` does.

## Vertical spacing

Vertical distance shows how closely two things are related. The closer the
relationship, the smaller the gap. Tokens live in
`src/assets/styles/_spacing.scss`.

| Token                    | Value | Relationship                                 | Examples                                                                      |
| ------------------------ | ----- | -------------------------------------------- | ----------------------------------------------------------------------------- |
| `--mifosx-space-pair`    | 4px   | Two parts of one item                        | Label and value (`dt`/`dd`), title and its caption, eyebrow and page title    |
| `--mifosx-space-group`   | 8px   | Siblings of the same kind in one group       | List rows, metadata lines, a heading's secondary line, footnote under figures |
| `--mifosx-space-block`   | 16px  | Distinct blocks inside one surface           | Surface heading to its content, figures to explanatory text                   |
| `--mifosx-space-related` | 16px  | Separate surfaces about the same subject     | Totals summary and the loan list it totals; an action bar and its error       |
| `--mifosx-space-section` | 32px  | Sections with a different subject or purpose | Session status and actions vs. the selected loans                             |

Choosing a gap:

1. Are the two elements inside the same surface? Use pair, group, or block.
2. Are they separate surfaces? Ask whether a user would describe them as the
   same topic. If yes, use related (16px). If they answer a different question
   or belong to a different step, use section (32px).
3. When unsure between two levels, pick the larger one. Unrelated content
   placed close together reads as one unit; extra space rarely misleads.

Page layout:

- The page container uses `.mifosx-stack-sections` (32px between children).
- Each group of related surfaces is wrapped in `.mifosx-stack-related` (16px
  between children).
- Do not put a flat `gap` on the page container. A single value for every
  section hides which sections belong together.
- Put conditional content (errors, warnings) in the group whose action or data
  it is about, so it never ends up separating two related surfaces.

These tokens are for vertical rhythm. Horizontal gaps inside rows (buttons,
chips, columns) keep their component values for now. Legacy utilities
(`.m-t-5` to `.m-t-80`, Tailwind `mt-*`) remain available, but new vertical
spacing between surfaces should use the stack classes or tokens.

## Reference implementation

`src/app/comite-otorgamiento/edit-sesion-comite/edit-sesion-comite.component.scss`
uses default surfaces for the next-action bar, summary rows, and loan-table
panels; the emphasis surface for the disbursal summary; and the table rules
above, all with the 8px container radius. Its page stacks two groups 32px
apart: session status (heading, stepper, next action, apply error) and the
selected loans (disbursal totals, selection list, loan tables), with 16px
inside each group.

## Known drift

Before these tokens existed, component styles used about 20 different radius
values (mostly 4px and 8px, plus 10, 12, 14, 16, and 20px), and table headers
used several greys and blues (`#f5f5f5`, `#f1f5f9`, `#edf2f5`, `#e8f2fa`).
Migrate a screen to the tokens when you touch it. The same blue emphasis
surface is currently drawn with 12px in
`loans-view/loan-account-actions/disburse/disburse.component.scss` and with
10px and 16px in `teller/operaciones/operaciones.component.scss`.

Vertical gaps were also chosen per component: about 15 distinct `gap` values
(mostly 8, 12, 16, and 4px, plus 2, 5, 6, 10, 20, 24, and 32px and several rem
values) and 5px-step margin utilities. When migrating, map each value to the
relationship it expresses rather than to the nearest number; for example a
12px gap is group spacing if the items are siblings and block spacing if they
are distinct blocks.

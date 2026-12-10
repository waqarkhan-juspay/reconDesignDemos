/**
 * The JSON panel a job's payload is shown in — Fee Module node 2487:48585, drawn identically
 * in the Workflow tab's opened job card and in the Jobs tab's detail pane.
 *
 * A header strip naming the language with a Copy button, then numbered lines: a 44px gutter,
 * then the line, 12/18 monospace, each row 26px tall.
 *
 * blend-gap: Blend 0.0.37 ships `CodeBlock`, and it is the right shape — `showLineNumbers`,
 * `header`, `language: 'json'` — but it cannot draw *this* JSON, because it hardcodes the
 * colours rather than taking them from a token. `CodeBlock/utils.ts:527-537` returns the
 * literals `#00C951` for a string value where the design has green[600] `#00A63E`,
 * `#FF6900` for a number where the design has gray[800], and `#99A0AE` for `null` where the
 * design has purple[600]. `ThemeProvider` reaches none of them: `getCodeBlockTokens` has a
 * `syntax` group, and `getTokenColor` consults it for every language *except* the five
 * `json-*` cases. Two more: its copy control is an icon with no label where the design has a
 * labelled secondary button, and its header leads with a `FileCode` glyph that the design
 * does not draw. So the panel is composed here, on the same foundation tokens Blend's own
 * CodeBlock reads — gray[25] body, gray[50] header, gray[200] hairlines, a 44px gutter.
 *
 * Delete this file the day `json-*` reaches `syntaxTokens`.
 */

import {
  ButtonV2,
  ButtonV2Size,
  ButtonV2Type,
  FOUNDATION_THEME,
} from '@juspay/blend-design-system'
import { Check } from 'lucide-react'
import { type CSSProperties } from 'react'
import copyIcon from '../../assets/icons/copy-03.svg'
import MaskIcon from '../../components/MaskIcon'
import { font, PrimitiveText } from '../../primitives'
import { HAIRLINE } from '../pacb/helpers'
import { Lift, LIFT } from './lift'
import { useCopy } from './useCopy'

const { colors } = FOUNDATION_THEME

/**
 * The panel's hairlines, drawn so they cost no layout.
 *
 * A Figma stroke sits inside the frame it is on and does not change its size; a CSS border
 * is in the box model and does. Left as borders, the 40px header rendered 41 and the panel
 * two taller again — which pushed every line number half a pixel off the design's 26px
 * step. An inset outline and an inset shadow draw in the same place and take no space, so
 * the panel's height is the lines inside it, as the frame says.
 */
const HEADER_RULE = `inset 0 -1px 0 ${colors.gray[200]}`

/** The design's icon size in the header button and the tag slots alike. */
const BUTTON_ICON = 14

/**
 * What a run of characters in a JSON line is, and the colour the design gives it
 * (node 2487:48597 for a number, :48612 for a boolean, :48697 for null, :48667 for a string
 * with escaped quotes in it).
 *
 * `plain` carries the indentation as well as anything the scanner does not recognise, which
 * is why it is gray[800] rather than a neutral: in the design the leading spaces belong to
 * the same span as the number after them.
 */
const INK = {
  key: colors.primary[600],
  string: colors.green[600],
  number: colors.gray[800],
  literal: colors.purple[600],
  punctuation: colors.gray[600],
  plain: colors.gray[800],
} as const

type Ink = keyof typeof INK
type Part = { text: string; ink: Ink }

const PUNCTUATION = '{}[],:'
const LITERALS = ['true', 'false', 'null']

/**
 * Split one line of JSON into coloured runs.
 *
 * Line-at-a-time rather than a parse of the whole document, because the panel draws lines and
 * a line is where the colour decision lives: a `"…"` is a key when the next thing on the line
 * is a colon and a value otherwise, which is the only context any of these colours need.
 *
 * The string case consumes `\\` plus whatever follows it, so the escaped quotes inside the
 * design's `"error"` value (node 2487:48667, where the whole thing is one green run) do not
 * end the string early.
 */
function tokenizeJsonLine(line: string): Part[] {
  const parts: Part[] = []
  let index = 0

  const isDigit = (char: string | undefined) => char !== undefined && char >= '0' && char <= '9'

  while (index < line.length) {
    const char = line[index]!

    if (char === '"') {
      let end = index + 1
      while (end < line.length) {
        if (line[end] === '\\') {
          end += 2
          continue
        }
        end += 1
        if (line[end - 1] === '"') break
      }
      const text = line.slice(index, end)
      // A key is a string the rest of the line answers with a colon.
      parts.push({ text, ink: /^\s*:/.test(line.slice(end)) ? 'key' : 'string' })
      index = end
      continue
    }

    if (isDigit(char) || (char === '-' && isDigit(line[index + 1]))) {
      let end = index + 1
      while (end < line.length && (isDigit(line[end]) || '.eE+-'.includes(line[end]!))) end += 1
      parts.push({ text: line.slice(index, end), ink: 'number' })
      index = end
      continue
    }

    const literal = LITERALS.find((word) => line.startsWith(word, index))
    if (literal) {
      parts.push({ text: literal, ink: 'literal' })
      index += literal.length
      continue
    }

    if (PUNCTUATION.includes(char)) {
      parts.push({ text: char, ink: 'punctuation' })
      index += 1
      continue
    }

    // Everything else — indentation, spaces, stray words — runs on until something above
    // would match again.
    let end = index + 1
    while (
      end < line.length &&
      line[end] !== '"' &&
      !PUNCTUATION.includes(line[end]!) &&
      !isDigit(line[end]) &&
      !LITERALS.some((word) => line.startsWith(word, end))
    ) {
      end += 1
    }
    parts.push({ text: line.slice(index, end), ink: 'plain' })
    index = end
  }

  return parts
}

/**
 * 12/18 JetBrains Mono at weight 400 — `code.md`, and the one place in the app that is not
 * rule 10's 500. Code is read a character at a time, and 500 at 12px closes the counters.
 * The weight prop comes after the spread, so it beats the 500 `font()` emits (rule 10).
 */
const CODE_TEXT: CSSProperties = {
  fontFamily: 'var(--font-mono)',
  ...font(FOUNDATION_THEME.font.size.code.md),
  fontWeight: FOUNDATION_THEME.font.weight[400],
}

function CodeLine({ number, line }: { number: number; line: string }) {
  return (
    <div className="flex pr-14">
      {/* h-full and items-end rather than a fixed height: line 16 of the design's payload
          wraps to five rows, and its number stays on the first of them. */}
      <div className="flex w-11 shrink-0 flex-col items-end px-2.5 pt-1" aria-hidden>
        <span style={{ ...CODE_TEXT, color: colors.gray[400] }}>{number}</span>
      </div>
      <code
        className="min-w-0 flex-1 py-1 pl-3 break-words whitespace-pre-wrap"
        style={CODE_TEXT}
      >
        {tokenizeJsonLine(line).map((part, at) => (
          <span key={at} style={{ color: INK[part.ink] }}>
            {part.text}
          </span>
        ))}
      </code>
    </div>
  )
}

export function JsonBlock({
  json,
  /** Names the payload in the header, and in the copy button's announcement. */
  label = 'JSON',
}: {
  json: string
  label?: string
}) {
  const { copied, copy } = useCopy(json)

  return (
    <div
      style={{
        outline: HAIRLINE,
        outlineOffset: -1,
        borderRadius: FOUNDATION_THEME.border.radius[8],
        backgroundColor: colors.gray[25],
      }}
      // The corners are on the frame, so the header's fill has to be clipped to them.
      className="flex w-full flex-col overflow-hidden"
    >
      <div
        className="flex items-center justify-between px-4 py-1"
        style={{ backgroundColor: colors.gray[50], boxShadow: HEADER_RULE }}
      >
        <PrimitiveText {...font(FOUNDATION_THEME.font.size.body.md)} color={colors.gray[900]}>
          {label}
        </PrimitiveText>
        <Lift shadow={LIFT}>
          <ButtonV2
            buttonType={ButtonV2Type.SECONDARY}
            size={ButtonV2Size.SMALL}
            text="Copy"
            aria-label={copied ? `${label} copied` : `Copy ${label}`}
            leftSlot={{
              slot: copied ? (
                <Check size={BUTTON_ICON} color={colors.green[600]} />
              ) : (
                <MaskIcon src={copyIcon} size={BUTTON_ICON} />
              ),
              maxHeight: BUTTON_ICON,
            }}
            onClick={copy}
          />
        </Lift>
      </div>
      {/* The line cell wraps and only the gutter is fixed, so a long payload line runs on
          under its own number rather than scrolling the panel sideways — which is what the
          design does with the 560-character error string on line 16. */}
      <div className="flex flex-col py-4">
        {json.split('\n').map((line, at) => (
          <CodeLine key={at} number={at + 1} line={line} />
        ))}
      </div>
    </div>
  )
}

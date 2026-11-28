import { describe, expect, it } from "vitest"
import { builtInThemes } from "../../../shared/built-in-themes"
import { hexColorOf } from "../../../shared/hex-color-channels"
import type { Theme } from "../../../shared/theme"
import { contrastRatio } from "../../../shared/theme-contrast"
import { fullScreenBackground } from "./full-screen-background"

const textColorsOf = ({ tokens }: Theme) => ({
  canvas: tokens["color-canvas"],
  foreground: tokens["color-foreground"],
  muted: tokens["color-muted"],
})

const darkTheme = textColorsOf(builtInThemes.dark)
const lightTheme = textColorsOf(builtInThemes.light)

// Covers' colors, which no theme controls.
const navy = hexColorOf([31, 58, 95])
const blush = hexColorOf([244, 195, 201])
const aubergine = hexColorOf([45, 30, 47])

const isReadableOn = (background: string, theme: typeof darkTheme) =>
  contrastRatio(theme.foreground, background) >= 4.5 &&
  contrastRatio(theme.muted, background) >= 4.5

describe("fullScreenBackground", () => {
  it("keeps an artwork color the theme's text already reads on", () => {
    expect(fullScreenBackground(navy, darkTheme)).toBe(navy)
  })

  // A pale cover would otherwise leave white text unreadable.
  it("darkens a pale artwork color until a dark theme's text reads on it", () => {
    const background = fullScreenBackground(blush, darkTheme)

    expect(isReadableOn(background, darkTheme)).toBe(true)
    expect(background).not.toBe(darkTheme.canvas)
  })

  it("lightens a deep artwork color until a light theme's text reads on it", () => {
    const background = fullScreenBackground(aubergine, lightTheme)

    expect(isReadableOn(background, lightTheme)).toBe(true)
    expect(background).not.toBe(lightTheme.canvas)
  })

  // An imported theme can fail its own contrast check; its canvas is still
  // the color its author chose for text to sit on.
  it("falls back to the canvas when no mix reads", () => {
    const grey = hexColorOf([119, 119, 119])
    const lighterGrey = hexColorOf([136, 136, 136])
    const unreadableTheme = { canvas: grey, foreground: lighterGrey, muted: lighterGrey }

    expect(fullScreenBackground(blush, unreadableTheme)).toBe(grey)
  })
})

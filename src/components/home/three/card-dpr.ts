/**
 * The sharpest Home's card draws at in a touch screen's browser (a phone's or a tablet's), pixels per point, before the quality governor scales
 * it by its level's share of a phone's 2 (scene-canvas.tsx `webDpr`): the 1.25 every web canvas drew at before the explorer's touch cap
 * (wave 1's), stepping down with the governor as that did, to 0.78 on its last rung. At the explorer's 1.5 the card shaded 1.44 times the
 * pixels, and a phone browser on the software renderer took a quarter longer a frame with the same animals (docs/island-performance.md,
 * "Cost of the full cast"). One value for both canvases: a phone app's resolution is the governor's alone (scene-canvas.native.tsx takes the
 * card's `touchDpr` and leaves it).
 */
export const CARD_TOUCH_WEB_DPR = 1.25;

#!/bin/bash
# ScubaGo's icon, splash mark and the web's icons, from two pictures of the app's own: the Coral Reef's lagoon as the explorer shows it
# (assets/brand/lagoon.jpg) and the reef manta's plate, large (assets/brand/manta.webp: scripts/art/build-plates.mjs --only=reef-manta --width=2000).
# Needs ImageMagick. Run it from the repository's root after changing either: bash scripts/make-brand-art.sh
set -e
B=assets/brand; I=assets/images; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
# The manta gliding over the lagoon, its shadow on the sand under it.
convert $B/manta.webp -background none -rotate -28 "$T/turned.png"
over() { # over <width of the manta> <x,y offset> <blur> <out>: the turned manta with its shadow
  convert "$T/turned.png" -resize "$1x" "$T/m.png"
  convert "$T/m.png" \( +clone -background '#03324a' -shadow "60x$3+26+44" \) +swap -background none -layers merge +repage "$T/s.png"
  convert "$4" "$T/s.png" -gravity center -geometry "$2" -composite "$5"
}
over 980 +46+66 16 $B/lagoon.jpg "$T/icon.png"
convert "$T/icon.png" -alpha off -depth 8 -define png:compression-level=9 $I/icon.png
for size in 192 512; do convert "$T/icon.png" -resize ${size}x -alpha off -depth 8 public/icon-$size.png; done
convert "$T/icon.png" -resize 180x -alpha off -depth 8 public/apple-touch-icon.png
convert "$T/icon.png" -resize 48x -unsharp 0x.6 \( +clone -alpha extract -fill black -colorize 100 -fill white -draw 'roundrectangle 0,0 47,47 10,10' \) -alpha off -compose CopyOpacity -composite $I/favicon.png
# The small mark beside the name on a share card (src/components/share/card-kit.tsx).
convert "$T/icon.png" -resize 160x \( +clone -alpha extract -fill black -colorize 100 -fill white -draw 'roundrectangle 0,0 159,159 32,32' \) -alpha off -compose CopyOpacity -composite -quality 90 $I/mark.webp
# Android's two layers (the launcher shows the middle two thirds of each, and slides one over the other), and the themed icon's silhouette.
convert $B/lagoon.jpg -resize 512x -depth 8 $I/android-icon-background.png
convert -size 1024x1024 xc:none "$T/clear.png"; over 640 +30+42 12 "$T/clear.png" "$T/front.png"; convert "$T/front.png" -resize 512x -depth 8 $I/android-icon-foreground.png
convert "$T/turned.png" -trim +repage -resize 600x -channel RGB -fill white -colorize 100 +channel -gravity center -background none -extent 1024x1024 -resize 512x -strip -depth 8 $I/android-icon-monochrome.png
# The splash: the plate itself, on the app's own paper.
convert $B/manta.webp -resize 480x -background none -gravity center -extent 512x512 -depth 8 $I/splash-icon.png
# At night the same manta in lamplight (the theme's dark `tint`): the plate's black back would be lost on the dark page.
convert $B/manta.webp -channel RGB -fill '#E7C99A' -colorize 100 +channel -resize 480x -background none -gravity center -extent 512x512 -strip -depth 8 $I/splash-icon-dark.png
ls -la $I/*.png public/*.png | awk '{print $5, $9}'

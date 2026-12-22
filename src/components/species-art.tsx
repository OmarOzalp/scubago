import { Image } from 'expo-image';
import { memo, useEffect, useId, useMemo, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, ClipPath, Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import { luminance } from '@/components/ui/color';
import { Engraving } from '@/constants/theme';
import { useSchemeName, useTheme } from '@/hooks/use-theme';
import { PLATE_FILES, PLATE_OUTLINES } from '@/lib/plate-files';
import { cachedPlate, hasPlate, PLATE_BOX, type PlateDrawing, requestPlate } from '@/lib/plates';
import { ART_BOX, artFor, composeArt, type ArtShape } from '@/lib/species-art';
import type { Species } from '@/lib/types';

interface Props {
  species: Pick<Species, 'id' | 'category'>;
  /** Width in points; the drawing is 200×128, so the height follows. */
  width: number;
  /** false: only its outline, in pencil (a species still to find). */
  found?: boolean;
  /** The paper behind the drawing (fills a pencil outline). */
  paper?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * A field-guide drawing of a species: its own plate, a tinted print of the very animal that swims round the island
 * (scripts/art/build-plates.mjs), or for a species added by a diver (which has none) its group's drawing. Decorative: its
 * name is always written next to it.
 */
export const SpeciesArt = memo(function SpeciesArt({ species, width, found = true, paper, style }: Props) {
  const theme = useTheme();
  const backing = paper ?? theme.backgroundElement;
  if (PLATE_FILES[species.id] !== undefined) return found ? <Print id={species.id} width={width} style={style} /> : <Pencil id={species.id} width={width} paper={backing} style={style} />;
  return hasPlate(species.id) ? (
    <PlateArt id={species.id} width={width} found={found} paper={backing} style={style} />
  ) : (
    <GroupArt species={species} width={width} found={found} paper={backing} style={style} />
  );
});

/** The box the outlines are written in (scripts/art/plates/plate-view.ts): the plate's, five times the size. */
const OUTLINE_BOX = { width: 1000, height: 640 };

interface ArtProps {
  width: number;
  found: boolean;
  paper: string;
  style?: StyleProp<ViewStyle>;
}

/** The printed plate. */
function Print({ id, width, style }: { id: string; width: number; style?: StyleProp<ViewStyle> }) {
  const height = (width * PLATE_BOX.height) / PLATE_BOX.width;
  return (
    <View aria-hidden style={[{ width, height, pointerEvents: 'none' }, style]}>
      <Image source={PLATE_FILES[id]} style={{ width, height }} contentFit="contain" recyclingKey={id} />
    </View>
  );
}

/** Its outline in pencil: gone over twice, the second time a hair off the first, as a hand does. */
function Pencil({ id, width, paper, style }: { id: string; width: number; paper: string; style?: StyleProp<ViewStyle> }) {
  const height = (width * PLATE_BOX.height) / PLATE_BOX.width, line = Math.min(1.5, 0.8 + width / 500) * (OUTLINE_BOX.width / width);
  const lead = luminance(paper) < 0.3 ? Engraving.pencilOnDark : Engraving.pencil;
  return (
    <View aria-hidden style={[{ width, height, pointerEvents: 'none' }, style]}>
      <Svg width={width} height={height} viewBox={`0 0 ${OUTLINE_BOX.width} ${OUTLINE_BOX.height}`}>
        <Path d={PLATE_OUTLINES[id]} fill={lead} fillOpacity={0.07} stroke={lead} strokeOpacity={0.85} strokeWidth={line} strokeLinejoin="round" />
        <Path d={PLATE_OUTLINES[id]} fill="none" stroke={lead} strokeOpacity={0.35} strokeWidth={line * 0.8} strokeLinejoin="round" transform="rotate(0.7 500 320) translate(3 -2)" />
      </Svg>
    </View>
  );
}

/** An engraved plate, drawn when the queue reaches it (at once if it has been drawn before). */
function PlateArt({ id, width, found, paper, style }: ArtProps & { id: string }) {
  // Clip ids must be unique on the page (the web shares one document).
  const uid = `pl${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const height = (width * PLATE_BOX.height) / PLATE_BOX.width;
  const options = useMemo(() => ({ width, found, paper }), [width, found, paper]);
  const key = `${id}|${Math.round(width)}|${found}|${paper}`;
  const [ready, setReady] = useState<{ key: string; drawing: PlateDrawing | null } | null>(null);
  const drawing = ready?.key === key ? ready.drawing : (cachedPlate(id, options) ?? null);

  useEffect(() => {
    if (cachedPlate(id, options)) return;
    return requestPlate(id, options, (d) => setReady({ key, drawing: d }));
  }, [id, options, key]);

  return (
    // Hidden and untouchable on the wrapper: on the web, Svg hands its props straight to the <svg> element.
    <View aria-hidden style={[{ width, height, pointerEvents: 'none' }, style]}>
      {drawing ? (
        <Svg width={width} height={height} viewBox={`0 0 ${PLATE_BOX.width} ${PLATE_BOX.height}`}>
          <Defs>
            <ClipPath id={`${uid}-trunk`}>
              <Path d={drawing.trunk} />
            </ClipPath>
            <ClipPath id={`${uid}-body`}>
              <Path d={drawing.body} />
            </ClipPath>
          </Defs>
          {drawing.shapes.map((s, i) => (
            <Path
              key={i}
              d={s.d}
              fill={s.fill ?? 'none'}
              fillOpacity={s.fillOpacity}
              stroke={s.stroke}
              strokeWidth={s.strokeWidth}
              strokeOpacity={s.strokeOpacity}
              strokeDasharray={s.dash}
              strokeLinejoin="round"
              strokeLinecap="round"
              clipPath={s.clip ? `url(#${uid}-${s.clip})` : undefined}
            />
          ))}
        </Svg>
      ) : null}
    </View>
  );
}

/** The group drawing (a generic shark, ray, reef fish…) in the species' colours. */
function GroupArt({ species, width, found, paper, style }: ArtProps & { species: Pick<Species, 'id' | 'category'> }) {
  const scheme = useSchemeName();
  // Gradient and clip ids must be unique on the page (the web shares one document).
  const id = `sa${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const height = (width * ART_BOX.height) / ART_BOX.width;
  const art = useMemo(() => composeArt(artFor(species), { width, found, scheme, paper }), [species, width, found, scheme, paper]);
  const { shading } = art;

  const props = (s: ArtShape) => ({
    fill: s.fill === '@body' ? `url(#${id}-body)` : (s.fill ?? 'none'),
    fillOpacity: s.fillOpacity,
    stroke: s.stroke,
    strokeWidth: s.strokeWidth,
    strokeOpacity: s.strokeOpacity,
    strokeDasharray: s.dash,
    strokeLinejoin: 'round' as const,
    strokeLinecap: 'round' as const,
    clipPath: s.clip ? `url(#${id}-clip)` : undefined,
  });

  return (
    <View aria-hidden style={[{ width, height, pointerEvents: 'none' }, style]}>
      <Svg width={width} height={height} viewBox={`0 0 ${ART_BOX.width} ${ART_BOX.height}`}>
        <Defs>
          {shading.type === 'linear' ? (
            <LinearGradient id={`${id}-body`} x1="0" y1={shading.y1} x2="0" y2={shading.y2} gradientUnits="userSpaceOnUse">
              {shading.stops.map((st) => (
                <Stop key={st.offset} offset={st.offset} stopColor={st.color} />
              ))}
            </LinearGradient>
          ) : (
            <RadialGradient id={`${id}-body`} cx={shading.cx} cy={shading.cy} r={shading.r} gradientUnits="userSpaceOnUse">
              {shading.stops.map((st) => (
                <Stop key={st.offset} offset={st.offset} stopColor={st.color} />
              ))}
            </RadialGradient>
          )}
          <ClipPath id={`${id}-clip`}>
            <Path d={art.clip} />
          </ClipPath>
        </Defs>
        {art.shapes.map((s, i) =>
          s.kind === 'circle' ? <Circle key={i} cx={s.cx} cy={s.cy} r={s.r} {...props(s)} /> : <Path key={i} d={s.d} {...props(s)} />,
        )}
      </Svg>
    </View>
  );
}

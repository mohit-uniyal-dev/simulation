import type { ReactNode } from "react";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";

/**
 * Scene furniture and street objects, drawn as flat vectors in one palette on a
 * 100 x 100 grid with the object standing on y = 96. Swap any of these for an
 * illustration later without touching the scenes that place them.
 */

const C = {
  wood: "#B9834F",
  woodDark: "#8A5A33",
  woodLight: "#D9A974",
  metal: "#9AA3B5",
  metalDark: "#6C7489",
  white: "#FBF8F2",
  cream: "#F2E6CF",
  teal: "#1C9AA0",
  tealDark: "#12777C",
  indigo: "#3B3A78",
  indigoDark: "#2A2958",
  marigold: "#F5A524",
  marigoldDark: "#D4861A",
  coral: "#E4675C",
  leaf: "#4FA36A",
  leafDark: "#2F7A4A",
  sky: "#8FD0EE",
  glass: "#CDEBF7",
  ink: "#2A2740",
  shadow: "rgba(20,16,40,0.18)",
};

const shadow = (cx = 50, rx = 38) => <Ellipse cx={cx} cy={96} rx={rx} ry={4} fill={C.shadow} />;

/** What a prop may need to know about the moment it is drawn in. */
interface DrawContext {
  minuteOfDay: number;
}

const DRAW: Record<string, (ctx: DrawContext) => ReactNode> = {
  bed: () => (
    <>
      {shadow(50, 46)}
      <Rect x="6" y="46" width="8" height="48" rx="3" fill={C.woodDark} />
      <Rect x="86" y="62" width="8" height="32" rx="3" fill={C.woodDark} />
      <Rect x="8" y="68" width="84" height="18" rx="4" fill={C.wood} />
      <Rect x="10" y="58" width="80" height="16" rx="6" fill={C.white} />
      <Rect x="36" y="58" width="56" height="18" rx="6" fill={C.teal} />
      <Rect x="36" y="58" width="56" height="6" rx="3" fill={C.tealDark} opacity={0.5} />
      <Rect x="13" y="52" width="24" height="12" rx="6" fill={C.cream} />
    </>
  ),
  desk: () => (
    <>
      {shadow(50, 44)}
      <Rect x="8" y="62" width="84" height="7" rx="2" fill={C.woodLight} />
      <Rect x="12" y="69" width="6" height="26" fill={C.woodDark} />
      <Rect x="82" y="69" width="6" height="26" fill={C.woodDark} />
      <Rect x="58" y="69" width="26" height="18" rx="2" fill={C.wood} />
      <Circle cx="71" cy="78" r="1.800" fill={C.woodDark} />
      <Rect x="30" y="30" width="40" height="27" rx="3" fill={C.ink} />
      <Rect x="33" y="33" width="34" height="21" rx="1.500" fill={C.sky} />
      <Path d="M36 50 46 40l6 6 5-4 8 8z" fill={C.white} opacity={0.5} />
      <Rect x="47" y="57" width="6" height="5" fill={C.metalDark} />
      <Rect x="40" y="60" width="20" height="2.500" rx="1" fill={C.metal} />
      <Rect x="16" y="55" width="9" height="7" rx="1.500" fill={C.coral} />
      <Path d="M25 57c3 0 3 4 0 4" stroke={C.coral} strokeWidth={1.500} fill="none" />
    </>
  ),
  cabinet: () => (
    <>
      {shadow(50, 30)}
      <Rect x="24" y="40" width="52" height="55" rx="3" fill={C.metal} />
      {[46, 63, 80].map((y) => (
        <Rect key={y} x="28" y={y - 2} width="44" height="13" rx="2" fill={C.metalDark} opacity={0.45} />
      ))}
      {[46, 63, 80].map((y) => (
        <Rect key={y} x="44" y={y + 2.500} width="12" height="3" rx="1.500" fill={C.white} />
      ))}
      <Rect x="30" y="30" width="18" height="10" rx="1.500" fill={C.marigold} />
      <Rect x="50" y="33" width="20" height="7" rx="1.500" fill={C.teal} />
    </>
  ),
  wallClock: ({ minuteOfDay }) => (
    <>
      <Circle cx="50" cy="50" r="30" fill={C.ink} />
      <Circle cx="50" cy="50" r="25" fill={C.white} />
      {[0, 90, 180, 270].map((a) => (
        <Path key={a} d="M50 28v4" stroke={C.metal} strokeWidth={2} strokeLinecap="round" transform={`rotate(${a} 50 50)`} />
      ))}
      <Path d="M50 50V37" stroke={C.ink} strokeWidth={4} strokeLinecap="round" transform={`rotate(${((minuteOfDay / 60) % 12) * 30} 50 50)`} />
      <Path d="M50 50V30" stroke={C.ink} strokeWidth={2.600} strokeLinecap="round" transform={`rotate(${(minuteOfDay % 60) * 6} 50 50)`} />
      <Circle cx="50" cy="50" r="3" fill={C.coral} />
    </>
  ),
  frame: () => (
    <>
      <Rect x="18" y="22" width="64" height="52" rx="3" fill={C.woodDark} />
      <Rect x="24" y="28" width="52" height="40" fill={C.sky} />
      <Path d="M24 68 42 46l12 12 8-7 14 17z" fill={C.leaf} />
      <Circle cx="64" cy="38" r="5" fill={C.marigold} />
    </>
  ),
  sofa: () => (
    <>
      {shadow(50, 46)}
      <Rect x="12" y="44" width="76" height="34" rx="10" fill={C.indigo} />
      <Rect x="6" y="58" width="16" height="32" rx="7" fill={C.indigoDark} />
      <Rect x="78" y="58" width="16" height="32" rx="7" fill={C.indigoDark} />
      <Rect x="18" y="64" width="64" height="20" rx="6" fill={C.indigo} />
      <Path d="M50 64v20" stroke={C.indigoDark} strokeWidth={2} />
      <Rect x="24" y="52" width="18" height="14" rx="4" fill={C.marigold} />
      <Rect x="14" y="88" width="6" height="7" fill={C.woodDark} />
      <Rect x="80" y="88" width="6" height="7" fill={C.woodDark} />
    </>
  ),
  tv: () => (
    <>
      {shadow(50, 34)}
      <Rect x="18" y="74" width="64" height="14" rx="3" fill={C.wood} />
      <Rect x="24" y="88" width="5" height="8" fill={C.woodDark} />
      <Rect x="71" y="88" width="5" height="8" fill={C.woodDark} />
      <Rect x="14" y="30" width="72" height="42" rx="4" fill={C.ink} />
      <Rect x="18" y="34" width="64" height="34" rx="2" fill={C.teal} />
      <Path d="M18 62 40 44l14 12 10-8 18 16v4H18z" fill={C.tealDark} />
      <Circle cx="68" cy="43" r="4" fill={C.marigold} />
    </>
  ),
  floorLamp: () => (
    <>
      {shadow(50, 16)}
      <Rect x="48" y="38" width="4" height="54" fill={C.metalDark} />
      <Rect x="38" y="90" width="24" height="5" rx="2.500" fill={C.metalDark} />
      <Path d="M34 40 42 14h16l8 26z" fill={C.marigold} />
      <Path d="M34 40 42 14h6l-4 26z" fill={C.marigoldDark} opacity={0.4} />
    </>
  ),
  plant: () => (
    <>
      {shadow(50, 20)}
      <Path d="M50 70C36 60 30 44 36 26c8 10 12 24 14 44zM50 70c14-10 20-26 14-44-8 10-12 24-14 44zM50 72c-2-18-2-36 0-52 4 16 4 34 0 52z" fill={C.leaf} />
      <Path d="M50 70C36 60 30 44 36 26c8 10 12 24 14 44z" fill={C.leafDark} />
      <Path d="M34 68h32l-5 27H39z" fill={C.coral} />
      <Rect x="32" y="66" width="36" height="6" rx="2" fill="#C9544A" />
    </>
  ),
  stove: () => (
    <>
      {shadow(50, 40)}
      <Rect x="14" y="52" width="72" height="43" rx="3" fill={C.white} />
      <Rect x="14" y="52" width="72" height="8" rx="3" fill={C.metal} />
      <Rect x="24" y="68" width="52" height="22" rx="3" fill={C.metalDark} opacity={0.35} />
      {[26, 40, 60, 74].map((x) => (
        <Circle key={x} cx={x} cy={56} r="2" fill={C.ink} />
      ))}
      <Rect x="30" y="40" width="30" height="12" rx="3" fill={C.metalDark} />
      <Rect x="60" y="44" width="16" height="3" rx="1.500" fill={C.ink} />
      <Ellipse cx="45" cy="40" rx="15" ry="3" fill={C.metal} />
    </>
  ),
  diningTable: () => (
    <>
      {shadow(50, 44)}
      <Rect x="6" y="60" width="88" height="7" rx="3" fill={C.woodLight} />
      <Rect x="14" y="67" width="6" height="28" fill={C.woodDark} />
      <Rect x="80" y="67" width="6" height="28" fill={C.woodDark} />
      <Ellipse cx="38" cy="58" rx="13" ry="3.500" fill={C.white} />
      <Ellipse cx="38" cy="57" rx="8" ry="2" fill={C.marigold} />
      <Rect x="60" y="46" width="10" height="13" rx="2" fill={C.glass} />
      <Rect x="60" y="52" width="10" height="7" rx="2" fill={C.sky} />
    </>
  ),
  fridge: () => (
    <>
      {shadow(50, 26)}
      <Rect x="26" y="14" width="48" height="81" rx="5" fill={C.white} />
      <Rect x="26" y="14" width="48" height="81" rx="5" fill={C.metal} opacity={0.25} />
      <Path d="M26 44h48" stroke={C.metalDark} strokeWidth={2} />
      <Rect x="32" y="26" width="3.500" height="12" rx="1.700" fill={C.metalDark} />
      <Rect x="32" y="50" width="3.500" height="16" rx="1.700" fill={C.metalDark} />
      <Rect x="50" y="22" width="12" height="9" fill={C.marigold} />
    </>
  ),
  shower: () => (
    <>
      {shadow(50, 30)}
      <Rect x="20" y="20" width="60" height="75" rx="4" fill={C.glass} opacity={0.6} />
      <Rect x="20" y="20" width="60" height="75" rx="4" fill="none" stroke={C.metal} strokeWidth={3} />
      <Path d="M68 26v10M68 36H50" stroke={C.metalDark} strokeWidth={3} strokeLinecap="round" />
      <Path d="M42 36h16l3 6H39z" fill={C.metalDark} />
      {[42, 48, 54, 60].map((x, i) => (
        <Path key={x} d={`M${x} ${48 + (i % 2) * 6}v8`} stroke={C.teal} strokeWidth={2} strokeLinecap="round" />
      ))}
    </>
  ),
  mirror: () => (
    <>
      <Rect x="26" y="10" width="48" height="60" rx="24" fill={C.woodDark} />
      <Rect x="31" y="15" width="38" height="50" rx="19" fill={C.glass} />
      <Path d="M38 30 52 20M40 42l18-14" stroke={C.white} strokeWidth={3} strokeLinecap="round" opacity={0.8} />
      <Rect x="20" y="78" width="60" height="6" rx="2" fill={C.woodLight} />
      <Rect x="30" y="70" width="6" height="9" rx="2" fill={C.coral} />
      <Rect x="40" y="72" width="5" height="7" rx="2" fill={C.teal} />
    </>
  ),
  basket: () => (
    <>
      {shadow(50, 28)}
      <Path d="M24 56h52l-6 39H30z" fill={C.woodLight} />
      <Path d="M27 68h46M29 80h42" stroke={C.wood} strokeWidth={2.500} />
      <Path d="M30 56c2-12 10-16 20-10 8-8 18-2 20 10z" fill={C.coral} />
      <Path d="M46 46c4-8 12-8 18 0" fill={C.teal} />
    </>
  ),
  broom: () => (
    <>
      {shadow(50, 14)}
      <Rect x="48" y="8" width="4" height="62" rx="2" fill={C.woodDark} />
      <Path d="M36 70h28l6 25H30z" fill={C.marigold} />
      <Path d="M40 76v18M50 76v18M60 76v18" stroke={C.marigoldDark} strokeWidth={2} />
      <Rect x="36" y="66" width="28" height="7" rx="2" fill={C.coral} />
    </>
  ),
  tram: () => (
    <>
      {shadow(50, 48)}
      <Path d="M50 6v14M38 20h24" stroke={C.metalDark} strokeWidth={2.500} />
      <Rect x="4" y="22" width="92" height="62" rx="12" fill={C.marigold} />
      <Rect x="4" y="58" width="92" height="26" rx="10" fill={C.white} />
      <Rect x="4" y="54" width="92" height="6" fill={C.marigoldDark} />
      {[12, 34, 56, 78].map((x) => (
        <Rect key={x} x={x} y="30" width="16" height="20" rx="3" fill={C.glass} />
      ))}
      <Circle cx="24" cy="88" r="7" fill={C.ink} />
      <Circle cx="76" cy="88" r="7" fill={C.ink} />
      <Circle cx="24" cy="88" r="2.500" fill={C.metal} />
      <Circle cx="76" cy="88" r="2.500" fill={C.metal} />
    </>
  ),
  metro: () => (
    <>
      <Rect x="0" y="92" width="100" height="3" fill={C.metalDark} />
      {[6, 22, 38, 54, 70, 86].map((x) => (
        <Rect key={x} x={x} y="94" width="8" height="3" fill={C.woodDark} opacity={0.7} />
      ))}
      <Rect x="10" y="80" width="28" height="9" rx="3" fill={C.ink} />
      <Rect x="58" y="80" width="28" height="9" rx="3" fill={C.ink} />
      {[16, 32, 64, 80].map((x) => (
        <Circle key={x} cx={x} cy="88" r="5" fill={C.metalDark} stroke={C.ink} strokeWidth={2} />
      ))}
      <Path d="M2 32a12 12 0 0 1 12-12h84v62H2z" fill={C.white} />
      <Rect x="2" y="60" width="96" height="8" fill={C.teal} />
      <Rect x="2" y="68" width="96" height="14" fill={C.metal} />
      <Path d="M8 32a6 6 0 0 1 6-6h14v24H8z" fill={C.glass} />
      {[38, 62].map((x) => (
        <Rect key={x} x={x} y="26" width="18" height="24" rx="2" fill={C.glass} />
      ))}
      <Rect x="86" y="26" width="12" height="52" fill={C.metalDark} opacity={0.35} />
      <Circle cx="11" cy="56" r="2.500" fill={C.marigold} />
    </>
  ),
  auto: () => (
    <>
      {shadow(50, 40)}
      <Path d="M16 52c2-22 14-30 36-30h14c10 0 16 8 18 30z" fill={C.marigold} />
      <Path d="M22 50c2-14 10-22 26-22v22z" fill={C.glass} />
      <Rect x="52" y="30" width="24" height="20" rx="3" fill={C.ink} opacity={0.75} />
      <Rect x="10" y="50" width="80" height="32" rx="8" fill={C.leafDark} />
      <Rect x="10" y="50" width="80" height="7" fill={C.marigoldDark} />
      <Circle cx="14" cy="64" r="3.500" fill={C.white} />
      <Circle cx="26" cy="88" r="8" fill={C.ink} />
      <Circle cx="76" cy="88" r="8" fill={C.ink} />
      <Circle cx="26" cy="88" r="3" fill={C.metal} />
      <Circle cx="76" cy="88" r="3" fill={C.metal} />
    </>
  ),
  scooter: () => (
    <>
      {shadow(50, 38)}
      <Path d="M28 34h10l8 40h22l6-18h8" stroke={C.teal} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Rect x="46" y="50" width="26" height="8" rx="4" fill={C.ink} />
      <Path d="M22 30h16" stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
      <Circle cx="24" cy="84" r="11" fill={C.ink} />
      <Circle cx="80" cy="84" r="11" fill={C.ink} />
      <Circle cx="24" cy="84" r="4" fill={C.metal} />
      <Circle cx="80" cy="84" r="4" fill={C.metal} />
      <Circle cx="30" cy="42" r="3.500" fill={C.marigold} />
    </>
  ),
  building: () => (
    <>
      <Rect x="14" y="10" width="72" height="86" rx="3" fill={C.metal} />
      <Rect x="14" y="10" width="72" height="8" fill={C.metalDark} />
      {[24, 42, 60].flatMap((y) =>
        [22, 44, 66].map((x) => <Rect key={`${x}-${y}`} x={x} y={y} width="13" height="12" rx="1.500" fill={(x + y) % 3 === 0 ? C.marigold : C.glass} />),
      )}
      <Rect x="42" y="78" width="16" height="18" fill={C.ink} opacity={0.6} />
    </>
  ),
  busStop: () => (
    <>
      {shadow(50, 30)}
      <Rect x="20" y="30" width="5" height="65" fill={C.metalDark} />
      <Rect x="75" y="30" width="5" height="65" fill={C.metalDark} />
      <Rect x="14" y="22" width="72" height="10" rx="3" fill={C.teal} />
      <Rect x="25" y="36" width="50" height="34" fill={C.glass} opacity={0.7} />
      <Rect x="28" y="76" width="44" height="5" rx="2" fill={C.woodLight} />
      <Circle cx="50" cy="27" r="3" fill={C.white} />
    </>
  ),
  weights: () => (
    <>
      {shadow(50, 42)}
      <Rect x="12" y="42" width="5" height="53" fill={C.metalDark} />
      <Rect x="83" y="42" width="5" height="53" fill={C.metalDark} />
      <Rect x="10" y="52" width="80" height="5" rx="2" fill={C.metal} />
      <Rect x="10" y="74" width="80" height="5" rx="2" fill={C.metal} />
      {[22, 44, 66].map((x) => (
        <Rect key={x} x={x} y="40" width="14" height="12" rx="3" fill={C.ink} />
      ))}
      {[28, 54].map((x) => (
        <Rect key={x} x={x} y="62" width="18" height="12" rx="3" fill={C.coral} />
      ))}
    </>
  ),
  gymBench: () => (
    <>
      {shadow(50, 36)}
      <Rect x="14" y="66" width="64" height="9" rx="4" fill={C.ink} />
      <Rect x="20" y="75" width="5" height="20" fill={C.metalDark} />
      <Rect x="66" y="75" width="5" height="20" fill={C.metalDark} />
      <Path d="M84 30v65M72 44h24" stroke={C.metalDark} strokeWidth={4} strokeLinecap="round" />
      <Rect x="66" y="38" width="6" height="12" rx="2" fill={C.coral} />
      <Rect x="96" y="38" width="4" height="12" rx="2" fill={C.coral} />
    </>
  ),
  cafeCounter: () => (
    <>
      {shadow(50, 46)}
      <Rect x="6" y="56" width="88" height="39" rx="3" fill={C.wood} />
      <Rect x="4" y="50" width="92" height="8" rx="3" fill={C.woodLight} />
      <Path d="M14 64v26M30 64v26M70 64v26M86 64v26" stroke={C.woodDark} strokeWidth={2} opacity={0.5} />
      <Rect x="18" y="28" width="22" height="22" rx="3" fill={C.metalDark} />
      <Rect x="22" y="33" width="14" height="8" rx="1.500" fill={C.ink} />
      <Rect x="56" y="40" width="10" height="10" rx="2" fill={C.white} />
      <Path d="M66 43c4 0 4 5 0 5" stroke={C.white} strokeWidth={2} fill="none" />
      <Rect x="74" y="36" width="12" height="14" rx="6" fill={C.glass} />
      <Circle cx="80" cy="44" r="3" fill={C.marigold} />
    </>
  ),
  chaiStall: () => (
    <>
      {shadow(50, 46)}
      <Path d="M4 30 14 10h72l10 20z" fill={C.coral} />
      <Path d="M4 30h92v6H4z" fill={C.marigold} />
      {[14, 30, 46, 62, 78].map((x, i) => (
        <Path key={x} d={`M${x} 36h8l-4 6z`} fill={i % 2 ? C.teal : C.marigold} />
      ))}
      <Rect x="10" y="36" width="4" height="59" fill={C.woodDark} />
      <Rect x="86" y="36" width="4" height="59" fill={C.woodDark} />
      <Rect x="8" y="62" width="84" height="33" rx="2" fill={C.wood} />
      <Rect x="6" y="58" width="88" height="6" rx="2" fill={C.woodLight} />
      <Path d="M24 58V48a8 8 0 0 1 16 0v10z" fill={C.metal} />
      <Path d="M40 50c6-2 8-6 8-8" stroke={C.metal} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Rect x="30" y="38" width="4" height="4" rx="2" fill={C.ink} />
      {[58, 68, 78].map((x) => (
        <Path key={x} d={`M${x} 50h7l-1 8h-5z`} fill={C.glass} />
      ))}
      {[58, 68, 78].map((x) => (
        <Path key={x} d={`M${x + 0.500} 53h6l-.7 5h-4.600z`} fill="#B5722E" />
      ))}
    </>
  ),
  tree: () => (
    <>
      {shadow(50, 26)}
      <Rect x="45" y="58" width="10" height="38" rx="3" fill={C.woodDark} />
      <Circle cx="50" cy="36" r="28" fill={C.leaf} />
      <Circle cx="32" cy="46" r="16" fill={C.leaf} />
      <Circle cx="68" cy="46" r="16" fill={C.leaf} />
      <Circle cx="42" cy="28" r="14" fill={C.leafDark} opacity={0.5} />
    </>
  ),
  parkBench: () => (
    <>
      {shadow(50, 40)}
      <Rect x="12" y="56" width="76" height="6" rx="2" fill={C.woodLight} />
      <Rect x="12" y="66" width="76" height="6" rx="2" fill={C.wood} />
      <Rect x="10" y="76" width="80" height="7" rx="2" fill={C.woodLight} />
      <Path d="M18 56v40M82 56v40" stroke={C.metalDark} strokeWidth={4} strokeLinecap="round" />
    </>
  ),
  bookshelf: () => (
    <>
      {shadow(50, 34)}
      <Rect x="16" y="10" width="68" height="86" rx="3" fill={C.woodDark} />
      {[14, 40, 66].map((y) => (
        <Rect key={y} x="20" y={y} width="60" height="22" fill={C.wood} />
      ))}
      {[14, 40, 66].flatMap((y, row) =>
        [0, 1, 2, 3, 4, 5].map((i) => (
          <Rect
            key={`${y}-${i}`}
            x={22 + i * 9.500}
            y={y + 3 + ((i + row) % 3)}
            width="7"
            height={19 - ((i + row) % 3)}
            rx="1"
            fill={[C.coral, C.teal, C.marigold, C.indigo, C.leaf, C.cream][(i + row * 2) % 6]}
          />
        )),
      )}
    </>
  ),
  shopShelf: () => (
    <>
      {shadow(50, 40)}
      <Rect x="8" y="14" width="84" height="82" rx="3" fill={C.cream} />
      {[36, 60, 84].map((y) => (
        <Rect key={y} x="8" y={y} width="84" height="4" fill={C.woodLight} />
      ))}
      {[22, 46, 70].flatMap((y, row) =>
        [0, 1, 2, 3, 4].map((i) => (
          <Rect
            key={`${y}-${i}`}
            x={14 + i * 15.500}
            y={y + (i % 2) * 3}
            width="11"
            height={14 - (i % 2) * 3}
            rx="2"
            fill={[C.coral, C.leaf, C.marigold, C.teal, C.indigo][(i + row) % 5]}
          />
        )),
      )}
    </>
  ),
  cart: () => (
    <>
      {shadow(52, 30)}
      <Path d="M14 26h10l8 44h46l8-32H30" stroke={C.metalDark} strokeWidth={4} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <Path d="M32 42h50l-5 22H36z" fill={C.metal} opacity={0.4} />
      <Rect x="40" y="30" width="12" height="18" rx="2" fill={C.coral} />
      <Rect x="56" y="26" width="10" height="22" rx="2" fill={C.leaf} />
      <Circle cx="40" cy="86" r="6" fill={C.ink} />
      <Circle cx="72" cy="86" r="6" fill={C.ink} />
    </>
  ),
  barCounter: () => (
    <>
      {shadow(50, 46)}
      <Rect x="6" y="54" width="88" height="41" rx="3" fill={C.indigoDark} />
      <Rect x="4" y="48" width="92" height="8" rx="3" fill={C.woodLight} />
      <Path d="M26 48V34l-8-10h20l-8 10" fill={C.glass} />
      <Path d="M22 28h12l-4 5h-4z" fill={C.coral} />
      <Rect x="58" y="30" width="8" height="18" rx="2" fill={C.leaf} />
      <Rect x="60" y="22" width="4" height="9" fill={C.leaf} />
      <Rect x="72" y="34" width="8" height="14" rx="2" fill={C.marigold} />
    </>
  ),
  stringLights: () => (
    <>
      <Path d="M0 20c20 22 30 22 50 6 20 16 30 16 50-6" stroke={C.ink} strokeWidth={1.500} fill="none" />
      {[
        [10, 30],
        [24, 37],
        [38, 34],
        [50, 27],
        [62, 34],
        [76, 37],
        [90, 30],
      ].map(([x, y], i) => (
        <Circle key={i} cx={x} cy={y} r="4" fill={[C.marigold, C.coral, C.teal][i % 3]} />
      ))}
    </>
  ),
  readingTable: () => (
    <>
      {shadow(50, 40)}
      <Rect x="10" y="62" width="80" height="7" rx="3" fill={C.woodLight} />
      <Rect x="18" y="69" width="6" height="26" fill={C.woodDark} />
      <Rect x="76" y="69" width="6" height="26" fill={C.woodDark} />
      <Path d="M34 60 50 56l16 4v-4L50 52l-16 4z" fill={C.white} />
      <Path d="M50 52v8" stroke={C.metal} strokeWidth={1.500} />
      <Path d="M74 62V44l-8-8" stroke={C.metalDark} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M58 34 68 30l4 10z" fill={C.marigold} />
    </>
  ),
  tiffin: () => (
    <>
      {shadow(50, 18)}
      {[52, 66, 80].map((y) => (
        <Rect key={y} x="34" y={y} width="32" height="13" rx="4" fill={C.metal} />
      ))}
      {[52, 66, 80].map((y) => (
        <Rect key={y} x="34" y={y} width="32" height="3" rx="1.500" fill={C.white} opacity={0.6} />
      ))}
      <Path d="M30 50c0-12 8-16 20-16s20 4 20 16M30 50v40M70 50v40" stroke={C.metalDark} strokeWidth={3} fill="none" strokeLinecap="round" />
    </>
  ),
  streetLamp: () => (
    <>
      {shadow(50, 12)}
      <Rect x="48" y="20" width="4" height="75" fill={C.metalDark} />
      <Path d="M50 20c0-8 16-10 22-4" stroke={C.metalDark} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Path d="M66 14h14l-3 8H69z" fill={C.marigold} />
    </>
  ),
  chair: () => (
    <>
      {shadow(50, 30)}
      <Rect x="24" y="14" width="52" height="46" rx="10" fill={C.indigo} />
      <Rect x="30" y="20" width="40" height="30" rx="6" fill={C.indigoDark} opacity={0.5} />
      <Rect x="20" y="60" width="60" height="10" rx="5" fill={C.indigoDark} />
      <Rect x="47" y="70" width="6" height="16" fill={C.metalDark} />
      <Path d="M26 92h48M50 86v6" stroke={C.metalDark} strokeWidth={5} strokeLinecap="round" />
      <Circle cx="26" cy="93" r="3" fill={C.ink} />
      <Circle cx="74" cy="93" r="3" fill={C.ink} />
    </>
  ),
  stool: () => (
    <>
      {shadow(50, 24)}
      <Rect x="26" y="60" width="48" height="9" rx="4.500" fill={C.woodLight} />
      <Path d="M32 69 26 95M68 69l6 26M50 69v26" stroke={C.woodDark} strokeWidth={5} strokeLinecap="round" />
      <Path d="M30 84h40" stroke={C.woodDark} strokeWidth={3} />
    </>
  ),
  armchair: () => (
    <>
      {shadow(50, 40)}
      <Rect x="18" y="16" width="64" height="56" rx="14" fill={C.coral} />
      <Rect x="8" y="48" width="18" height="40" rx="8" fill="#C9564C" />
      <Rect x="74" y="48" width="18" height="40" rx="8" fill="#C9564C" />
      <Rect x="20" y="60" width="60" height="26" rx="6" fill="#D85D52" />
      <Rect x="16" y="86" width="6" height="9" fill={C.woodDark} />
      <Rect x="78" y="86" width="6" height="9" fill={C.woodDark} />
    </>
  ),
  car: () => (
    <>
      {shadow(50, 44)}
      <Path d="M24 54c4-14 12-22 28-22h10c10 0 16 8 22 22z" fill={C.teal} />
      <Path d="M32 52c3-9 9-14 20-14v14zM56 38h6c7 0 11 5 15 14H56z" fill={C.glass} />
      <Rect x="6" y="52" width="88" height="26" rx="10" fill={C.teal} />
      <Rect x="6" y="66" width="88" height="6" fill={C.tealDark} />
      <Rect x="84" y="58" width="9" height="6" rx="2" fill={C.marigold} />
      <Rect x="7" y="58" width="6" height="6" rx="2" fill={C.coral} />
      <Circle cx="28" cy="80" r="10" fill={C.ink} />
      <Circle cx="72" cy="80" r="10" fill={C.ink} />
      <Circle cx="28" cy="80" r="4" fill={C.metal} />
      <Circle cx="72" cy="80" r="4" fill={C.metal} />
    </>
  ),
  noticeBoard: () => (
    <>
      <Rect x="6" y="18" width="88" height="62" rx="4" fill={C.wood} />
      <Rect x="11" y="23" width="78" height="52" rx="2" fill="#C99B6B" />
      <Rect x="16" y="28" width="24" height="18" fill={C.white} />
      <Rect x="46" y="28" width="18" height="26" fill={C.cream} />
      <Rect x="70" y="30" width="14" height="14" fill={C.sky} />
      <Rect x="18" y="52" width="20" height="16" fill={C.marigold} opacity={0.85} />
      <Rect x="68" y="50" width="16" height="20" fill={C.white} />
      {[
        [28, 29],
        [55, 29],
        [77, 31],
        [28, 53],
        [76, 51],
      ].map(([x, y]) => (
        <Circle key={`${x}-${y}`} cx={x} cy={y} r="1.800" fill={C.coral} />
      ))}
    </>
  ),
  // ----- Keepsakes: small things that stand on the shelf -----
  keepPhoto: () => (
    <>
      <Rect x="14" y="22" width="72" height="74" rx="5" fill={C.woodDark} />
      <Rect x="21" y="29" width="58" height="60" fill={C.cream} />
      <Circle cx="40" cy="52" r="9" fill={C.coral} />
      <Circle cx="60" cy="50" r="9" fill={C.teal} />
      <Path d="M26 89c0-14 6-22 14-22s14 8 14 22zM46 89c0-14 6-24 14-24s14 10 14 24z" fill={C.indigo} />
    </>
  ),
  keepPlanter: () => (
    <>
      <Path d="M30 62h40l-5 34H35z" fill={C.marigoldDark} />
      <Rect x="26" y="56" width="48" height="9" rx="3" fill={C.marigold} />
      <Path d="M50 58V30" stroke={C.leafDark} strokeWidth={4} strokeLinecap="round" />
      <Path d="M50 44c-14-2-20-12-18-22 12 2 18 10 18 22zM50 36c12-2 18-10 16-20-12 2-16 9-16 20zM50 54c-10 0-16-6-16-14 10 0 16 6 16 14z" fill={C.leaf} />
    </>
  ),
  keepLamp: () => (
    <>
      <Circle cx="50" cy="40" r="34" fill={C.marigold} opacity={0.22} />
      <Path d="M30 44 40 14h20l10 30z" fill={C.marigold} />
      <Rect x="47" y="44" width="6" height="40" fill={C.metalDark} />
      <Rect x="32" y="84" width="36" height="12" rx="5" fill={C.metalDark} />
    </>
  ),
  keepTrophy: () => (
    <>
      <Path d="M30 14h40v20c0 14-9 24-20 24S30 48 30 34z" fill={C.marigold} />
      <Path d="M30 20H16c0 14 6 22 16 22M70 20h14c0 14-6 22-16 22" stroke={C.marigoldDark} strokeWidth={5} fill="none" />
      <Rect x="45" y="56" width="10" height="18" fill={C.marigoldDark} />
      <Rect x="28" y="74" width="44" height="22" rx="4" fill={C.woodDark} />
      <Path d="M44 28l4 8 9-12" stroke={C.white} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  keepJar: () => (
    <>
      <Rect x="34" y="20" width="32" height="10" rx="3" fill={C.metalDark} />
      <Path d="M28 40a10 10 0 0 1 10-10h24a10 10 0 0 1 10 10v46a10 10 0 0 1-10 10H38a10 10 0 0 1-10-10z" fill={C.glass} stroke={C.metal} strokeWidth={3} />
      <Circle cx="42" cy="82" r="8" fill={C.marigold} />
      <Circle cx="58" cy="80" r="8" fill={C.marigoldDark} />
      <Circle cx="50" cy="68" r="8" fill={C.marigold} />
      <Circle cx="44" cy="56" r="7" fill={C.marigoldDark} />
    </>
  ),
  keepJournals: () => (
    <>
      <Rect x="18" y="76" width="64" height="20" rx="3" fill={C.indigo} />
      <Rect x="22" y="58" width="58" height="18" rx="3" fill={C.coral} />
      <Rect x="16" y="40" width="62" height="18" rx="3" fill={C.teal} />
      <Rect x="24" y="24" width="52" height="16" rx="3" fill={C.marigold} />
      <Path d="M22 86h10M26 67h10M20 49h10M28 32h10" stroke={C.white} strokeWidth={3} strokeLinecap="round" opacity={0.8} />
    </>
  ),
  blackboard: () => (
    <>
      {shadow(50, 40)}
      <Rect x="14" y="74" width="5" height="22" fill={C.woodDark} />
      <Rect x="81" y="74" width="5" height="22" fill={C.woodDark} />
      <Rect x="6" y="18" width="88" height="58" rx="3" fill={C.wood} />
      <Rect x="10" y="22" width="80" height="50" rx="1.500" fill="#2F5D50" />
      <Path d="M18 34h30M18 43h44M18 52h22" stroke={C.white} strokeWidth={2.400} strokeLinecap="round" opacity={0.85} />
      <Path d="M62 58l8-14 8 14z" stroke={C.marigold} strokeWidth={2} fill="none" strokeLinejoin="round" />
      <Rect x="40" y="73" width="20" height="3" rx="1" fill={C.white} />
    </>
  ),
  schoolDesk: () => (
    <>
      {shadow(50, 34)}
      <Rect x="14" y="52" width="72" height="8" rx="2" fill={C.woodLight} />
      <Rect x="20" y="60" width="5" height="35" fill={C.metalDark} />
      <Rect x="75" y="60" width="5" height="35" fill={C.metalDark} />
      <Rect x="24" y="74" width="52" height="4" fill={C.metal} />
      <Rect x="30" y="44" width="22" height="8" rx="1.500" fill={C.coral} />
      <Rect x="32" y="40" width="22" height="5" rx="1.500" fill={C.teal} />
      <Rect x="62" y="40" width="4" height="12" rx="2" fill={C.marigold} />
    </>
  ),
  hospitalBed: () => (
    <>
      {shadow(50, 46)}
      <Rect x="6" y="38" width="6" height="56" rx="3" fill={C.metal} />
      <Rect x="88" y="52" width="6" height="42" rx="3" fill={C.metal} />
      <Rect x="8" y="64" width="84" height="8" rx="3" fill={C.metalDark} />
      <Rect x="10" y="54" width="80" height="12" rx="5" fill={C.white} />
      <Rect x="12" y="46" width="24" height="12" rx="5" fill={C.glass} />
      <Rect x="42" y="52" width="48" height="14" rx="5" fill={C.sky} />
      <Circle cx="14" cy="93" r="4" fill={C.ink} />
      <Circle cx="88" cy="93" r="4" fill={C.ink} />
      <Rect x="60" y="72" width="22" height="14" rx="2" fill={C.white} />
      <Path d="M64 77h14M64 81h9" stroke={C.metal} strokeWidth={1.800} strokeLinecap="round" />
    </>
  ),
  ivStand: () => (
    <>
      {shadow(50, 16)}
      <Rect x="48" y="12" width="4" height="82" rx="2" fill={C.metal} />
      <Path d="M36 14h28" stroke={C.metal} strokeWidth={4} strokeLinecap="round" />
      <Rect x="28" y="16" width="16" height="24" rx="5" fill={C.glass} />
      <Rect x="28" y="28" width="16" height="12" rx="5" fill={C.sky} />
      <Path d="M36 40v26" stroke={C.sky} strokeWidth={1.800} />
      <Path d="M36 94h28" stroke={C.metalDark} strokeWidth={5} strokeLinecap="round" />
    </>
  ),
  labBench: () => (
    <>
      {shadow(50, 44)}
      <Rect x="6" y="60" width="88" height="8" rx="2" fill={C.white} />
      <Rect x="10" y="68" width="80" height="27" rx="2" fill={C.metal} />
      <Rect x="14" y="72" width="34" height="19" rx="2" fill={C.metalDark} />
      <Rect x="52" y="72" width="34" height="19" rx="2" fill={C.metalDark} />
      <Path d="M22 40h8M24 40v8l-7 12h18l-7-12v-8" fill={C.glass} stroke={C.metalDark} strokeWidth={1.500} strokeLinejoin="round" />
      <Path d="M19.500 55h13l2.500 5H17z" fill={C.teal} />
      <Rect x="42" y="36" width="7" height="24" rx="3.500" fill={C.glass} stroke={C.metalDark} strokeWidth={1.500} />
      <Rect x="42" y="48" width="7" height="12" rx="3.500" fill={C.coral} />
      <Rect x="53" y="40" width="7" height="20" rx="3.500" fill={C.glass} stroke={C.metalDark} strokeWidth={1.500} />
      <Rect x="53" y="50" width="7" height="10" rx="3.500" fill={C.marigold} />
      <Rect x="68" y="34" width="6" height="22" fill={C.ink} />
      <Rect x="62" y="54" width="22" height="6" rx="2" fill={C.ink} />
      <Path d="M71 36l10-8" stroke={C.ink} strokeWidth={5} strokeLinecap="round" />
      <Circle cx="82" cy="27" r="4" fill={C.metal} />
    </>
  ),
  scaffold: () => (
    <>
      {shadow(50, 44)}
      <Rect x="22" y="6" width="56" height="90" fill="#C9C2B6" />
      {[14, 36, 58].map((y) => (
        <Rect key={y} x="30" y={y} width="14" height="14" fill="#8E97A8" />
      ))}
      {[14, 36, 58].map((y) => (
        <Rect key={`r${y}`} x="56" y={y} width="14" height="14" fill="#8E97A8" />
      ))}
      <Path d="M12 96V10M88 96V10M50 96V10" stroke={C.marigoldDark} strokeWidth={3} />
      <Path d="M10 30h80M10 54h80M10 78h80" stroke={C.marigold} strokeWidth={3.500} />
      <Path d="M12 30l38 24M50 54l38 24" stroke={C.marigoldDark} strokeWidth={1.800} opacity={0.7} />
      <Rect x="14" y="76" width="34" height="4" fill={C.woodLight} />
      <Rect x="52" y="52" width="34" height="4" fill={C.woodLight} />
    </>
  ),
  mixer: () => (
    <>
      {shadow(50, 36)}
      <Path d="M20 92l12-30M70 92 60 62" stroke={C.metalDark} strokeWidth={5} strokeLinecap="round" />
      <Path d="M30 30h34l12 22-10 20H30l-10-20z" fill={C.marigold} />
      <Path d="M30 30h10L28 72h2L20 52z" fill={C.marigoldDark} opacity={0.6} />
      <Path d="M22 50h56" stroke={C.ink} strokeWidth={3} opacity={0.5} />
      <Circle cx="24" cy="90" r="7" fill={C.ink} />
      <Circle cx="68" cy="90" r="7" fill={C.ink} />
      <Circle cx="24" cy="90" r="2.500" fill={C.metal} />
      <Circle cx="68" cy="90" r="2.500" fill={C.metal} />
    </>
  ),
  cone: () => (
    <>
      {shadow(50, 26)}
      <Path d="M42 20h16l14 66H28z" fill={C.coral} />
      <Path d="M38.500 40h23l2.500 12H36zM33 66h34l2 10H31z" fill={C.white} />
      <Rect x="18" y="86" width="64" height="9" rx="3" fill={C.coral} />
    </>
  ),
  phone: () => (
    <>
      <Rect x="30" y="8" width="40" height="84" rx="9" fill={C.ink} />
      <Rect x="34" y="16" width="32" height="62" rx="3" fill={C.teal} />
      <Circle cx="50" cy="42" r="10" fill={C.white} opacity={0.9} />
      <Path d="M36 64h28M36 70h18" stroke={C.white} strokeWidth={3} strokeLinecap="round" opacity={0.8} />
      <Circle cx="50" cy="85" r="3" fill={C.metal} />
    </>
  ),
  letter: () => (
    <>
      <Rect x="10" y="26" width="80" height="54" rx="5" fill={C.white} />
      <Path d="M10 30 50 60l40-30" stroke={C.metal} strokeWidth={3} fill="none" strokeLinejoin="round" />
      <Rect x="68" y="32" width="14" height="14" rx="2" fill={C.coral} />
      <Path d="M18 68h26M18 74h16" stroke={C.metal} strokeWidth={3} strokeLinecap="round" />
    </>
  ),
};

export type PropName = keyof typeof DRAW;
export const PROP_NAMES = Object.keys(DRAW);

export function SceneProp({ name, size, minuteOfDay = 600 }: { name: string; size: number; /** For props that show the time. */ minuteOfDay?: number }) {
  const draw = DRAW[name];
  if (!draw) return null;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {draw({ minuteOfDay })}
    </Svg>
  );
}

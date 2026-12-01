import Svg, { Circle, Path, Rect } from "react-native-svg";

/** Small line-and-fill icons drawn in one style, on a 24 x 24 grid. */

export type IconName =
  | "energy"
  | "hunger"
  | "mood"
  | "health"
  | "social"
  | "bell"
  | "pause"
  | "play"
  | "close"
  | "warning"
  | "fork"
  | "star"
  | "dove"
  | "bed"
  | "plate"
  | "briefcase"
  | "transit"
  | "dumbbell"
  | "chat"
  | "sofa"
  | "drop"
  | "broom"
  | "bag"
  | "book"
  | "phone"
  | "letter"
  | "bandage"
  | "spark"
  | "heartbreak"
  | "tired"
  | "wrench"
  | "cap"
  | "board"
  | "stethoscope"
  | "flask"
  | "hardhat"
  | "pen"
  | "check";

interface Props {
  name: IconName;
  size?: number;
  color?: string;
}

export function Icon({ name, size = 20, color = "#FFFFFF" }: Props) {
  const s = { stroke: color, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  const f = { fill: color };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === "energy" && <Path d="M13 2 5 13.5h5.5L10 22l9-12h-6z" {...f} />}
      {name === "hunger" && (
        <>
          <Path d="M3 11h18a9 9 0 0 1-18 0z" {...f} />
          <Path d="M8 7c0-1.5 1.5-1.5 1.5-3M12.5 7c0-1.5 1.5-1.5 1.5-3" {...s} />
          <Path d="M7 21h10" {...s} />
        </>
      )}
      {name === "mood" && (
        <>
          <Circle cx="12" cy="12" r="9" {...s} />
          <Circle cx="9" cy="10" r="1.3" {...f} />
          <Circle cx="15" cy="10" r="1.3" {...f} />
          <Path d="M8.5 14.5c1 1.6 6 1.6 7 0" {...s} />
        </>
      )}
      {name === "health" && <Path d="M12 21C5 16 3 12.5 3 9a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 3.500-2 7-9 12z" {...f} />}
      {name === "social" && (
        <>
          <Circle cx="8.5" cy="8" r="3.2" {...f} />
          <Path d="M2.5 20c0-4 2.700-6 6-6s6 2 6 6z" {...f} />
          <Circle cx="17" cy="9" r="2.6" {...f} opacity={0.75} />
          <Path d="M15.500 14.200c3.500-.6 6 1.500 6 5.800h-4.700" {...f} opacity={0.75} />
        </>
      )}
      {name === "bell" && (
        <>
          <Path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7z" {...f} />
          <Path d="M10 20a2 2 0 0 0 4 0" {...s} />
        </>
      )}
      {name === "pause" && (
        <>
          <Rect x="6" y="5" width="4" height="14" rx="1.500" {...f} />
          <Rect x="14" y="5" width="4" height="14" rx="1.500" {...f} />
        </>
      )}
      {name === "play" && <Path d="M7 4.500v15a1 1 0 0 0 1.500.9l12-7.500a1 1 0 0 0 0-1.800l-12-7.500A1 1 0 0 0 7 4.500z" {...f} />}
      {name === "close" && <Path d="M6 6l12 12M18 6 6 18" {...s} />}
      {name === "warning" && (
        <>
          <Path d="M12 3 2 20h20z" {...f} />
          <Path d="M12 10v4" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" />
          <Circle cx="12" cy="17" r="1.100" fill="#FFFFFF" />
        </>
      )}
      {name === "fork" && <Path d="M12 21v-8M12 13 6 7M12 13l6-6M6 7V3M6 7H2.500M18 7V3M18 7h3.500" {...s} />}
      {name === "star" && <Path d="m12 2.500 2.900 6.100 6.600.8-4.900 4.500 1.300 6.600L12 17.200l-5.900 3.300 1.300-6.600L2.500 9.400l6.600-.8z" {...f} />}
      {name === "dove" && <Path d="M3 13c5 0 7-2 8-6 1 3 4 4 7 3l3-2-2 4c-1 4-4 7-9 7-3 0-5-1-6-2l4-1c-2 0-4-1-5-3z" {...f} />}
      {name === "bed" && (
        <>
          <Path d="M3 18V7M3 13h18v5M21 13v-1a3 3 0 0 0-3-3h-7v4" {...s} />
          <Circle cx="7" cy="10.500" r="1.800" {...f} />
        </>
      )}
      {name === "plate" && (
        <>
          <Circle cx="13" cy="12" r="6.500" {...s} />
          <Circle cx="13" cy="12" r="2.500" {...f} />
          <Path d="M3 4v7M3 11v9M5.500 4v4a2.500 2.500 0 0 1-5 0" {...s} />
        </>
      )}
      {name === "briefcase" && (
        <>
          <Rect x="3" y="7.500" width="18" height="12" rx="2" {...f} />
          <Path d="M9 7.500V5.500a1.500 1.500 0 0 1 1.500-1.500h3A1.500 1.500 0 0 1 15 5.500v2" {...s} />
        </>
      )}
      {name === "transit" && (
        <>
          <Rect x="5" y="3" width="14" height="14" rx="3" {...f} />
          <Path d="M8 20.500 9.500 17M16 20.500 14.500 17" {...s} />
          <Rect x="7.500" y="6" width="9" height="4" rx="1" fill="#FFFFFF" opacity={0.85} />
        </>
      )}
      {name === "dumbbell" && (
        <>
          <Path d="M8 12h8" {...s} />
          <Rect x="3" y="8" width="4" height="8" rx="1.500" {...f} />
          <Rect x="17" y="8" width="4" height="8" rx="1.500" {...f} />
        </>
      )}
      {name === "chat" && <Path d="M4 5h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" {...f} />}
      {name === "sofa" && (
        <>
          <Path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3" {...s} />
          <Path d="M3 12.500a2 2 0 0 1 4 0V15h10v-2.500a2 2 0 0 1 4 0V18H3z" {...f} />
        </>
      )}
      {name === "drop" && <Path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" {...f} />}
      {name === "broom" && <Path d="M19 3 11 11M8 10l6 6-3 5H4l1-6z" {...s} />}
      {name === "bag" && (
        <>
          <Path d="M5 8h14l-1 12H6z" {...f} />
          <Path d="M9 8V6.500a3 3 0 0 1 6 0V8" {...s} />
        </>
      )}
      {name === "book" && (
        <>
          <Path d="M4 5.500C6.500 4 9.500 4 12 5.500v14C9.500 18 6.500 18 4 19.500z" {...f} />
          <Path d="M20 5.500C17.500 4 14.500 4 12 5.500v14c2.500-1.500 5.500-1.500 8 0z" {...f} opacity={0.7} />
        </>
      )}
      {name === "phone" && <Rect x="7" y="2.500" width="10" height="19" rx="2.500" {...f} />}
      {name === "letter" && (
        <>
          <Rect x="3" y="5.500" width="18" height="13" rx="2" {...f} />
          <Path d="m4 7.500 8 6 8-6" stroke="#FFFFFF" strokeWidth={1.600} fill="none" />
        </>
      )}
      {name === "bandage" && (
        <>
          <Rect x="2.500" y="8.500" width="19" height="7" rx="3.500" transform="rotate(-35 12 12)" {...f} />
          <Circle cx="12" cy="12" r="1" fill="#FFFFFF" />
        </>
      )}
      {name === "spark" && <Path d="M12 2c.8 5 2.500 6.700 8 8-5.500 1.300-7.200 3-8 8-.8-5-2.500-6.700-8-8 5.500-1.300 7.200-3 8-8z" {...f} />}
      {name === "heartbreak" && (
        <>
          <Path d="M12 21C5 16 3 12.500 3 9a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 3.500-2 7-9 12z" {...f} />
          <Path d="m12 8-2 3.500 3.500 2L11.500 17" stroke="#FFFFFF" strokeWidth={1.600} fill="none" strokeLinejoin="round" />
        </>
      )}
      {name === "tired" && (
        <>
          <Circle cx="12" cy="12" r="9" {...s} />
          <Path d="M7.500 10.500h3M13.500 10.500h3M9.500 16h5" {...s} />
        </>
      )}
      {name === "wrench" && <Path d="M14.500 6.500a4 4 0 0 0 5 5l-9 9a2 2 0 0 1-3-3l9-9a4 4 0 0 1-2-2z" {...f} />}
      {name === "cap" && (
        <>
          <Path d="M12 4 1.500 9.500 12 15l10.500-5.500z" {...f} />
          <Path d="M6 13.500V17c0 1.700 2.700 3 6 3s6-1.300 6-3v-3.500" {...s} />
          <Path d="M21.500 10v5.500" {...s} />
        </>
      )}
      {name === "board" && (
        <>
          <Rect x="3" y="4" width="18" height="12" rx="1.500" {...s} />
          <Path d="M7 9h6M7 12h3M9 20l3-4 3 4" {...s} />
        </>
      )}
      {name === "stethoscope" && (
        <>
          <Path d="M6 3v6a4 4 0 0 0 8 0V3" {...s} />
          <Path d="M10 13v3a4 4 0 0 0 8 0v-1.500" {...s} />
          <Circle cx="18" cy="12" r="2.300" {...s} />
        </>
      )}
      {name === "flask" && (
        <>
          <Path d="M9.500 3h5M10 3v6l-5 9.500a1.500 1.500 0 0 0 1.300 2.200h11.400a1.500 1.500 0 0 0 1.300-2.200L14 9V3" {...s} />
          <Path d="M7.500 16h9l1.700 3.200H5.800z" {...f} />
        </>
      )}
      {name === "hardhat" && (
        <>
          <Path d="M4 16a8 8 0 0 1 16 0z" {...f} />
          <Rect x="2" y="16" width="20" height="3.500" rx="1.700" {...f} />
          <Path d="M12 5v4" stroke={color} strokeWidth={2.600} strokeLinecap="round" />
        </>
      )}
      {name === "pen" && (
        <>
          <Path d="M4 20l1-5L16 4l4 4L9 19z" {...s} />
          <Path d="M13.500 6.500l4 4" {...s} />
        </>
      )}
      {name === "check" && <Path d="M5 12.500l4.500 4.500L19 7.500" {...s} strokeWidth={2.600} />}
    </Svg>
  );
}

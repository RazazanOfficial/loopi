import {
  Lightbulb,
  CircleHelp,
  Sparkles,
  Heart,
  CircleAlert,
} from "lucide-react";
type Mood = "happy" | "oops" | "idea" | "curious" | "waiting" | "cheer";
const eyes = {
  happy: "M105 111v9m54-9v9",
  oops: "M96 112l9 9m-9 0 9-9m46 0 9 9m-9 0 9-9",
  idea: "M96 112v8m53-3q6-10 12 0",
  curious: "M105 108v10m52-7v10",
  waiting: "M95 116h12m42 0h12",
  cheer: "M94 118q7-13 14 0m40 0q7-13 14 0",
};
const mouth = {
  happy: "M111 144q14 25 36 0Z",
  oops: "M118 156q9-13 21 0",
  idea: "M116 148q10 12 24-2",
  curious: "M123 151a6 6 0 1 0 12 0a6 6 0 1 0-12 0",
  waiting: "M122 151h12",
  cheer: "M111 145q15 26 36 0Z",
};
export function Mascot({
  mood = "happy",
  badge = false,
}: {
  mood?: Mood;
  badge?: boolean;
}) {
  const Badge = {
    idea: Lightbulb,
    curious: CircleHelp,
    waiting: Sparkles,
    cheer: Heart,
    happy: Heart,
    oops: CircleAlert,
  }[mood];
  return (
    <span aria-hidden="true" className={"buddy " + mood}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 270 290">
        <g
          stroke="#191915"
          strokeWidth="4"
          strokeLinejoin="round"
          strokeLinecap="round"
          fill="none"
        >
          <ellipse
            cx="136"
            cy="266"
            rx="88"
            ry="6"
            fill="#191915"
            stroke="none"
          />
          <path d="M111 168q-2 47-42 64m73-62q27 13 40 56" strokeWidth="13" />
          <g fill="#fffdf3">
            <path d="M61 206q13-4 29 17l-15 18q-6 10-16 5l-30-28q-6-10 3-20 14-13 29 8Z" />
            <path d="M32 198q-5 8 7 19l30 28m-15-41 4 9m2-6 4 9M164 220l23-9q15-24 34-9 10 8 11 27l-55 20Z" />
            <path d="M231 220l-57 21m21-35 7 5m-11 0 6 5" />
          </g>
          <path d="M64 130Q5 145 33 189m146-63q32 38 53-8" strokeWidth="9" />
          <g fill="#fffdf3">
            <path d="M24 175q-10 16 2 22 5 10 16 3 14-4 6-16 11 1 4-10-12-10-28 1Z" />
            <path d="M217 121q-8-20 0-22 5-2 9 6l5-21q4-11 10-3l-2 18q10-8 12 3 11 7-5 21-14 8-29-2Z" />
            <path d="M224 107q15-6 15 2l-7 5m7-15-2 5" />
          </g>
          <g transform="rotate(-12 123 126)">
            <rect
              x="48"
              y="76"
              width="147"
              height="106"
              rx="17"
              fill="#191915"
            />
            <rect
              x="55"
              y="74"
              width="145"
              height="104"
              rx="14"
              fill="#ff6633"
            />
            <path d="M68 113v-14q0-12 11-12h97q11 0 11 11v17" fill="#fff7df" />
            <path
              d="M68 109h119v24q0 10-10 10H78q-10 0-10-10Z"
              fill="#ffca54"
            />
            <rect x="83" y="99" width="90" height="34" rx="17" fill="#191915" />
            <g fill="#fffdf3">
              <circle cx="101" cy="116" r="15" />
              <circle cx="155" cy="116" r="15" />
            </g>
            <path d={eyes[mood]} strokeWidth="7" />
            <path
              d={mouth[mood]}
              fill={
                ["happy", "cheer", "curious"].includes(mood)
                  ? "#191915"
                  : "none"
              }
            />
            <path d="M87 178l7-14h68l6 14M68 164h1m117 0h1" />
            <path d="M51 112C45 5 201 1 202 113" strokeWidth="15" />
            <path
              d="M55 75C73 23 157 12 189 68"
              stroke="#fffdf3"
              strokeWidth="3"
            />
            <rect x="36" y="98" width="25" height="53" rx="12" fill="#191915" />
            <rect x="29" y="103" width="18" height="40" rx="9" fill="#ffcb58" />
            <rect
              x="190"
              y="96"
              width="23"
              height="54"
              rx="10"
              fill="#191915"
            />
            <rect
              x="204"
              y="103"
              width="15"
              height="40"
              rx="8"
              fill="#ffcb58"
            />
          </g>
          <path
            d="M18 88l14 7m-6-22 10 10m173-58v29m0-29 20-6v10l-20 6"
            fill="#191915"
          />
          <ellipse cx="202" cy="55" rx="8" ry="6" fill="#191915" />
          <path
            d="M44 21q0 14 12 15-12 2-12 16-2-14-13-16 12-1 13-15Z"
            fill="#ffcb58"
            strokeWidth="3"
          />
        </g>
      </svg>
      {badge && (
        <Badge
          className="badge"
          size={20}
          stroke="#231b13"
          fill={
            mood === "oops"
              ? "#ff8b86"
              : mood === "cheer"
                ? "#79dea0"
                : "#ffce44"
          }
        />
      )}
    </span>
  );
}

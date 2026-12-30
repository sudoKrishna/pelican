import Svg, {
  Circle,
  Ellipse,
  G,
  Line,
  Path,
  Rect,
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
} from "react-native-svg";
import type { ExerciseId } from "../exercises";

const skin = "url(#humanSkin)",
  shade = "#D59673",
  ink = "#49352D",
  hair = "url(#humanHair)",
  accent = "#267C76";

export function ExerciseIllustration({
  id,
  amount,
  phase = 0,
  zoom = false,
}: {
  id: ExerciseId;
  amount: number;
  phase?: number;
  zoom?: boolean;
}) {
  const side = ["chin-tucks", "neck-curls", "mewing", "tongue-press"].includes(
    id,
  );
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={zoom ? "55 30 250 225" : "0 0 360 300"}
      accessibilityLabel={`${id} illustrated movement demonstration`}
    >
      <Defs>
        <LinearGradient id="humanSkin" x1="0" y1="0" x2="1" y2=".7">
          <Stop offset="0" stopColor="#F3C8A9" />
          <Stop offset=".5" stopColor="#E9B693" />
          <Stop offset="1" stopColor="#D9A17E" />
        </LinearGradient>
        <LinearGradient id="humanHair" x1="0" y1="0" x2=".7" y2="1">
          <Stop offset="0" stopColor="#665044" />
          <Stop offset=".6" stopColor="#44382F" />
          <Stop offset="1" stopColor="#332C29" />
        </LinearGradient>
        <LinearGradient id="humanShirt" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#688A85" />
          <Stop offset="1" stopColor="#345B59" />
        </LinearGradient>
        <RadialGradient id="humanBackdrop" cx=".5" cy=".42" r=".7">
          <Stop offset="0" stopColor="#FAFCF8" />
          <Stop offset="1" stopColor="#E6EFEB" />
        </RadialGradient>
      </Defs>
      <Rect width={360} height={300} fill="url(#humanBackdrop)" />
      <Circle
        cx={180}
        cy={159}
        r={120}
        fill="none"
        stroke="#DCE8E0"
        strokeWidth={1}
      />
      <Circle
        cx={180}
        cy={159}
        r={100}
        fill="none"
        stroke="#E4EDE6"
        strokeWidth={1}
      />
      <Ellipse
        cx={180}
        cy={291}
        rx={113}
        ry={8}
        fill="#BACBC3"
        opacity={0.25}
      />

      {id === "wall-posture" ? (
        <Wall amount={amount} />
      ) : side ? (
        <Side id={id} amount={amount} />
      ) : (
        <Front id={id} amount={amount} phase={phase} />
      )}
    </Svg>
  );
}

function Shoulders() {
  return (
    <G stroke={ink} strokeWidth={1.3} strokeLinejoin="round">
      <Path
        d="M69 300 L77 268 Q83 255 112 246 L150 230 L211 230 L251 246 Q280 255 286 270 L294 300"
        fill="url(#humanShirt)"
      />
      <Path
        d="M150 195 L149 230 Q148 242 126 248 Q143 273 181 275 Q218 273 235 248 Q211 241 211 230 L211 195"
        fill={skin}
      />
      <Path
        d="M153 203 L204 210 L206 234 Q182 246 151 224"
        fill={shade}
        stroke="none"
      />
      <Path
        d="M125 248 Q141 282 181 283 Q221 280 237 248"
        fill="none"
        stroke="#344D55"
        strokeWidth={5}
      />
    </G>
  );
}

function Front({
  id,
  amount: p,
  phase,
}: {
  id: ExerciseId;
  amount: number;
  phase: number;
}) {
  const puff = id === "cheek-puff" ? p : 0;
  const pinch = id === "fish-face" ? p : 0;
  const jaw = id === "jaw-clench-release" ? 3 * (1 - p) : 0;
  const transfer =
    (1 +
      Math.cos(Math.max(0, Math.min(1, (phase - 0.25) / 0.45)) * Math.PI * 2)) /
    2;
  const leftPuff = puff * (0.35 + 0.65 * transfer);
  const rightPuff = puff * (1 - 0.65 * transfer);
  const pupil = id === "eye-focus" ? p * 2 : 0;
  return (
    <G>
      <Shoulders />
      <G
        stroke={ink}
        strokeWidth={1.25}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Path
          d="M120 129 Q106 120 111 148 Q114 164 126 165 M239 129 Q253 121 249 147 Q245 165 235 165"
          fill={skin}
        />
        <Path
          d={`M121 103 Q119 68 180 66 Q241 68 239 105 L237 147 Q${243 + leftPuff * 8 - pinch * 8} 177 220 ${198 + jaw} Q198 ${222 + jaw} 180 ${223 + jaw} Q158 ${220 + jaw} 139 ${198 + jaw} Q${117 - rightPuff * 8 + pinch * 8} 178 122 147 Z`}
          fill={skin}
        />
        <Path
          d="M124 124 Q123 79 178 78 Q208 75 235 104 L235 119 Q223 106 212 100 Q169 114 144 100 L134 129 L124 139 Z"
          fill={shade}
          stroke="none"
          opacity={0.45}
        />
        <Path
          d="M123 139 Q110 110 116 83 Q118 69 133 61 Q126 46 146 47 Q170 29 194 40 Q217 30 232 51 Q249 54 247 77 Q250 98 237 135 L231 101 Q219 89 214 85 Q176 103 143 87 Q131 106 130 138 Z"
          fill={hair}
        />
        <Path
          d="M130 76 Q169 49 205 57 M143 69 Q181 46 216 62"
          fill="none"
          stroke="#665043"
          strokeWidth={3}
        />
        <Path
          d="M137 124 Q151 117 165 124 M195 124 Q209 117 224 124"
          fill="none"
          strokeWidth={4}
        />
        <Path
          d="M137 137 Q151 128 165 138 Q151 144 137 137 M195 138 Q209 128 223 137 Q209 144 195 138"
          fill="#F5EBDF"
        />
        <Circle
          cx={152 + pupil}
          cy={136}
          r={3.7}
          fill="#584B37"
          stroke="none"
        />
        <Circle
          cx={208 - pupil}
          cy={136}
          r={3.7}
          fill="#584B37"
          stroke="none"
        />
        <Circle cx={152 + pupil} cy={136} r={2} fill={ink} stroke="none" />
        <Circle cx={208 - pupil} cy={136} r={2} fill={ink} stroke="none" />
        <Path
          d="M177 139 L173 161 Q179 166 187 161"
          fill="none"
          stroke="#B6795D"
        />
        <Path
          d="M167 168 Q170 165 174 168 M186 168 Q191 165 194 168"
          fill="none"
          stroke="#A66F56"
        />
        <Ellipse
          cx={143 - leftPuff * 5 + pinch * 5}
          cy={168}
          rx={15 + leftPuff * 5 - pinch * 7}
          ry={14}
          fill="#DFA080"
          opacity={0.26}
          stroke="none"
        />
        <Ellipse
          cx={218 + rightPuff * 5 - pinch * 5}
          cy={168}
          rx={15 + rightPuff * 5 - pinch * 7}
          ry={14}
          fill="#DFA080"
          opacity={0.26}
          stroke="none"
        />
        {pinch > 0.01 ? (
          <Ellipse
            cx={180}
            cy={188}
            rx={17 - pinch * 10}
            ry={3 + pinch * 6}
            fill="#AE6B60"
            stroke="#935A50"
          />
        ) : (
          <G transform={`translate(0 ${jaw * 0.4})`}>
            <Path
              d="M161 186 Q171 180 180 184 Q189 180 200 186 Q182 198 161 186"
              fill="#C38273"
              stroke="none"
            />
            <Path d="M160 186 Q180 189 200 186" fill="none" stroke="#8E584D" />
            <Path d="M172 202 Q180 205 190 201" fill="none" stroke="#C89170" />
          </G>
        )}
      </G>
      {id === "jaw-clench-release" ? (
        <G opacity={0.12 + p * 0.55} fill={accent}>
          <Ellipse cx={137} cy={188} rx={8} ry={15} />
          <Ellipse cx={224} cy={188} rx={8} ry={15} />
        </G>
      ) : null}
      {id === "fish-face" ? (
        <G stroke={accent} strokeWidth={2.5} fill="none">
          <Path d="M87 176 L109 176 L102 170 M109 176 L102 182 M272 176 L251 176 L258 170 M251 176 L258 182" />
        </G>
      ) : null}
      {id === "cheek-puff" ? (
        <G
          stroke={accent}
          strokeWidth={2.5}
          fill="none"
          opacity={0.4 + p * 0.6}
        >
          <Path d="M107 174 L84 174 L91 168 M84 174 L91 180 M253 174 L276 174 L269 168 M276 174 L269 180" />
        </G>
      ) : null}
      {id === "eye-focus" ? <Focus amount={p} /> : null}
      {id === "lymphatic-depuff" ? <Massage amount={p} phase={phase} /> : null}
    </G>
  );
}

function Side({ id, amount: p }: { id: ExerciseId; amount: number }) {
  const tuck = id === "chin-tucks" ? -p * 14 : 0;
  const tilt = id === "neck-curls" ? p * 11 : 0;
  const mouth = id === "mewing" || id === "tongue-press";
  // Keep the neck attached to the same rotating landmarks as the head,
  // while the base stays anchored inside the shirt collar.
  const anchor = (x: number, y: number): [number, number] => {
    const angle = (tilt * Math.PI) / 180;
    return [
      153 + (x - 153) * Math.cos(angle) - (y - 174) * Math.sin(angle) + tuck,
      174 + (x - 153) * Math.sin(angle) + (y - 174) * Math.cos(angle),
    ];
  };
  const [backX, backY] = anchor(140, 167);
  const [frontX, frontY] = anchor(201, 193);
  const [muscleX, muscleY] = anchor(151, 166);

  return (
    <G>
      {/* The shoulder is in profile too; a frontal collar makes the neck look twisted. */}
      <Path
        d="M78 300 C75 271 87 252 111 241 L140 224 L190 224 Q209 235 228 248 Q254 268 263 300 Z"
        fill="url(#humanShirt)"
        stroke={ink}
        strokeWidth={1.2}
      />
      <Path
        d={`M${backX} ${backY} C${backX + 3} ${backY + 24} ${135 + tuck * 0.35} 213 126 224 Q115 235 104 240 Q126 253 156 255 Q190 260 216 242 Q203 233 198 224 C${193 + tuck * 0.25} 216 ${frontX - 10} ${frontY + 14} ${frontX} ${frontY} Z`}
        fill={skin}
      />
      <Path
        d={`M${backX} ${backY} C${backX + 3} ${backY + 24} ${135 + tuck * 0.35} 213 126 224 Q115 235 104 240 M${frontX} ${frontY} C${frontX - 10} ${frontY + 14} ${193 + tuck * 0.25} 216 198 224 Q203 233 216 242`}
        fill="none"
        stroke={ink}
        strokeWidth={1.2}
        strokeLinecap="round"
      />
      {/* Soft muscle plane runs from behind the ear into the fixed collarbone. */}
      <Path
        d={`M${muscleX} ${muscleY} Q${muscleX + 6} ${muscleY + 36} 182 244 L193 247 Q${muscleX + 26} ${muscleY + 30} ${muscleX + 8} ${muscleY + 1} Z`}
        fill="#C68F6E"
        opacity={0.17}
      />
      <Path
        d={`M${muscleX + 4} ${muscleY + 11} Q${muscleX + 18} ${muscleY + 47} 187 242`}
        fill="none"
        stroke="#B98365"
        strokeWidth={1.1}
        opacity={0.32}
      />
      <Path
        d={`M${frontX - 22} ${frontY + 3} Q${frontX - 10} ${frontY + 9} ${frontX - 3} ${frontY + 4} Q${frontX - 10} ${frontY + 15} ${frontX - 8} ${frontY + 21} Q${frontX - 25} ${frontY + 15} ${frontX - 22} ${frontY + 3}`}
        fill={shade}
        opacity={0.23}
      />
      <Path
        d="M153 244 Q171 242 190 247"
        fill="none"
        stroke="#BB896A"
        strokeWidth={1.1}
        opacity={0.45}
      />
      <Path
        d="M104 240 Q128 257 158 259 Q192 265 216 242"
        fill="none"
        stroke="#2F504F"
        strokeWidth={5}
        strokeLinecap="round"
      />
      <Path
        d="M104 247 Q129 264 158 266 Q194 271 221 247"
        fill="none"
        stroke="#789A90"
        strokeWidth={1}
        opacity={0.65}
      />
      <Path
        d="M113 257 Q95 270 101 300 M220 259 Q230 279 228 300"
        fill="none"
        stroke="#315856"
        strokeWidth={1.2}
        opacity={0.55}
      />
      <G
        transform={`translate(${tuck} 0) rotate(${tilt} 153 174)`}
        stroke={ink}
        strokeWidth={1.3}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Path
          d="M134 151 Q111 130 121 92 Q127 60 171 57 Q210 55 225 84 L227 108 Q230 121 237 128 L247 136 Q248 141 239 144 L236 154 L240 163 Q238 167 234 168 L236 178 Q234 187 223 191 L197 202 Q178 207 157 189 Z"
          fill={skin}
        />
        <Path
          d="M155 164 Q176 183 195 185 Q209 191 223 190 Q197 206 180 200 Q165 192 155 164 Z"
          fill={shade}
          opacity={0.26}
          stroke="none"
        />
        <Path
          d="M135 166 Q112 150 110 123 Q104 94 117 73 Q109 60 131 56 Q151 35 175 40 Q209 27 227 48 Q246 58 232 82 Q222 94 198 86 L185 103 Q191 114 177 129 L164 143 L153 167 Z"
          fill={hair}
        />
        <Path
          d="M126 79 Q157 51 202 57 M134 68 Q162 47 187 50"
          fill="none"
          stroke="#665043"
          strokeWidth={3}
        />
        <Path
          d="M158 137 Q138 120 139 143 Q140 165 155 164 L164 153"
          fill={skin}
        />
        <Path
          d="M151 139 Q144 133 146 147 L153 151"
          fill="none"
          stroke="#B6795D"
        />
        <Path d="M207 111 Q217 107 226 113" fill="none" strokeWidth={3} />
        <Path d="M208 121 Q218 116 225 123 Q217 127 208 121" fill="#FFF9F1" />
        <Circle cx={221} cy={121} r={2.5} fill={ink} stroke="none" />
        <Path
          d="M237 142 L242 143 M224 160 Q234 158 241 162 M226 166 L236 168"
          fill="none"
          stroke="#A56957"
        />
        {mouth ? (
          <G>
            <Path
              d="M183 147 Q204 135 227 146 L230 173 Q205 181 187 168 Z"
              fill="#F9E5D8"
              opacity={0.95}
              stroke="#BA8A72"
            />
            <Path d="M188 148 Q208 139 225 148" fill="none" stroke={ink} />
            <Path
              d={`M190 167 Q207 ${164 - p * 18} 224 ${160 - p * 12} Q218 173 197 173 Z`}
              fill="#CE7B7F"
              stroke="#A85864"
            />
            <Path
              d="M204 160 L204 149 M200 153 L204 149 L208 153"
              stroke={accent}
              fill="none"
            />
          </G>
        ) : null}
      </G>
      {id === "chin-tucks" ? (
        <G stroke={accent} strokeWidth={2.5} fill="none">
          <Line
            x1={257}
            y1={121}
            x2={308}
            y2={121}
            strokeDasharray="4 5"
            strokeWidth={1.2}
            opacity={0.4}
          />
          <Circle cx={306} cy={121} r={3} strokeWidth={1.2} />
          <Line
            x1={140}
            y1={59}
            x2={140}
            y2={218}
            strokeDasharray="3 6"
            strokeWidth={1.2}
            opacity={0.22}
          />

          <Path d="M88 158 L60 158 L67 151 M60 158 L67 165" />
        </G>
      ) : null}
      {id === "neck-curls" ? (
        <Path
          d="M266 104 Q291 146 264 178 M264 178 L267 165 M264 178 L277 174"
          fill="none"
          stroke={accent}
          strokeWidth={2.5}
        />
      ) : null}
    </G>
  );
}

function Focus({ amount: p }: { amount: number }) {
  return (
    <G>
      <Path
        d="M286 300 L282 219 Q276 211 276 197 L276 176 Q276 166 283 166 Q290 166 290 176 L291 196 Q307 194 313 204 L316 236 L311 300"
        fill={skin}
        stroke={ink}
        strokeWidth={1.25}
      />
      <Circle
        cx={285}
        cy={162}
        r={13}
        fill="none"
        stroke={accent}
        strokeWidth={2.5}
        opacity={1 - p * 0.8}
      />
      <Circle
        cx={321}
        cy={83}
        r={13}
        fill="none"
        stroke={accent}
        strokeWidth={2.5}
        opacity={0.2 + p * 0.8}
      />
      <Path
        d="M239 130 L277 164 M241 123 L310 87"
        fill="none"
        stroke={accent}
        strokeDasharray="4 5"
        opacity={0.4}
      />
    </G>
  );
}

function Massage({ phase }: { amount: number; phase: number }) {
  const smooth = (value: number) => {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
  };
  const outward = smooth(phase / 0.45);
  const downward = smooth((phase - 0.5) / 0.3);
  const resetting = smooth((phase - 0.8) / 0.2);
  const x = outward * 42 * (1 - resetting);
  const y = (outward * 8 + downward * 64) * (1 - resetting);
  return (
    <G>
      {[-1, 1].map((side) => (
        <G
          key={side}
          transform={`translate(${180 + side * (21 + x)} ${169 + y}) scale(${side} 1)`}
          opacity={phase < 0.8 ? 1 : 0.35 + 0.65 * Math.abs(2 * resetting - 1)}
        >
          <Path
            d="M7 122 L-3 63 Q-14 44 -13 21 L-13 -8 Q-13 -14 -8 -14 Q-4 -14 -4 -8 L-3 13 L-2 -17 Q-2 -23 3 -23 Q8 -23 8 -17 L9 12 L10 -14 Q10 -20 15 -20 Q20 -20 20 -14 L21 17 L22 -5 Q22 -11 27 -11 Q32 -11 32 -5 L33 28 L40 18 Q45 12 49 17 Q52 22 48 29 L35 52 L31 122"
            fill={skin}
            stroke={ink}
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
          <Path
            d="M-10 -6 L-6 -6 M1 -15 L5 -15 M13 -12 L17 -12 M25 -3 L29 -3"
            fill="none"
            stroke={shade}
            strokeWidth={1.3}
          />
        </G>
      ))}
      <Path
        d="M149 113 Q125 115 109 132 M109 132 L112 123 M109 132 L119 132 M211 113 Q235 115 251 132 M251 132 L248 123 M251 132 L241 132"
        fill="none"
        stroke={accent}
        strokeWidth={2}
      />
    </G>
  );
}

function Wall({ amount: p }: { amount: number }) {
  return (
    <G stroke={ink} strokeWidth={1.25} strokeLinejoin="round">
      <Rect
        x={113}
        y={29}
        width={10}
        height={250}
        rx={3}
        fill="#9BB4B9"
        stroke="none"
      />
      <Path d="M81 280 L278 280" stroke="#AFC2C3" />
      <G transform={`translate(${(1 - p) * 7} 0)`}>
        <Path
          d="M147 179 L178 179 L182 239 L190 270 L175 276 L158 226 L149 203 L144 270 L127 274 L132 218 Z"
          fill="#3A4C5A"
        />
        <Path
          d="M127 269 L143 268 L155 276 L154 281 L124 281 Z M174 268 L189 269 L205 276 L203 281 L173 281 Z"
          fill="#FBFBF6"
        />
        <Path
          d="M137 99 L158 96 Q183 102 187 124 L181 181 Q155 188 131 179 L129 130 Z"
          fill="url(#humanShirt)"
        />
        <Path d="M142 86 L142 102 Q152 110 164 101 L160 80" fill={skin} />
        <Path
          d="M132 60 Q130 34 151 34 Q176 33 177 58 L187 69 L179 73 L179 84 Q170 92 148 88 Z"
          fill={skin}
        />
        <Path
          d="M132 68 Q119 47 135 34 Q150 23 171 34 Q184 39 176 53 L154 49 L144 70 Z"
          fill={hair}
        />
        <Circle cx={172} cy={61} r={1.8} fill={ink} />
        <Path d="M175 77 L180 77" fill="none" />
        <Path
          d="M151 114 Q162 108 168 120 L165 158 L173 197 Q171 207 165 202 L153 163 Z"
          fill={skin}
        />
      </G>
      <G fill={accent} stroke="none" opacity={p * 0.7}>
        <Circle cx={127} cy={61} r={4} />
        <Circle cx={128} cy={114} r={4} />
        <Circle cx={129} cy={174} r={4} />
        <Circle cx={126} cy={270} r={4} />
      </G>
    </G>
  );
}

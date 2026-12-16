import React, { useId } from "react";
import { Image, StyleSheet } from "react-native";
import Svg, { ClipPath, Defs, Ellipse, G, Image as Texture, Path } from "react-native-svg";
import { Cycle, Motion } from "./CopitoMotion";
import { colors } from "./theme";

export const poses = {
  happy: require("../../assets/copito/saludo.png"),
  train: require("../../assets/copito/pesas.png"),
  food: require("../../assets/copito/comida.png"),
  celebrate: require("../../assets/copito/festejo.png"),
  rest: require("../../assets/copito/siesta.png"),
  drink: require("../../assets/copito/agua.png"),
};
export type Mood = keyof typeof poses;
type Art = { size: number; mood: Mood };

export function Still({ size, mood }: Art) {
  return <Image accessible={false} source={poses[mood]} resizeMode="contain" style={{ width: size, height: size }} />;
}

// Separate the paws and props at their seams. Under moving pieces, use a
// patch of the same rabbit's fur so the original paw doesn't show through.
function Piece({ size, mood, path, offset = [0, 0], shade, children }: Art & {
  path: string;
  offset?: [number, number];
  shade?: number;
  children?: React.ReactNode;
}) {
  const clip = "fur" + useId().replace(/[^a-z0-9]/gi, "");
  return (
    <Svg width={size} height={size} viewBox="0 0 512 512" style={StyleSheet.absoluteFill} accessible={false}>
      <Defs><ClipPath id={clip}><Path d={path} /></ClipPath></Defs>
      <G clipPath={`url(#${clip})`}>
        <Texture href={poses[mood]} width={512} height={512} x={offset[0]} y={offset[1]} />
        {shade && <Path d={path} fill={colors.shadow} opacity={shade} />}
        {children}
      </G>
    </Svg>
  );
}

function Blink(art: Art) {
  const training = art.mood === "train";
  return (
    <Motion frames={[
      [1.55,0,0,0,0], [1.61,0,0,0,1], [1.72,0,0,0,1], [1.79,0,0,0,0],
      [4.94,0,0,0,0], [5,0,0,0,1], [5.1,0,0,0,1], [5.17,0,0,0,0],
    ]}>
      <Piece {...art} offset={[0, 21]} path={training
        ? "M210 112h27v23h-27Z M287 84h23v22h-23Z"
        : "M213 100h24v22h-24Z M297 92h22v22h-22Z"}>
        <Path d={training ? "M215 126q9 5 17-5 M293 96q8 5 12-4" : "M218 111q7 8 15-1 M302 102q7 8 13-1"}
          stroke={colors.ink} strokeWidth={4} strokeLinecap="round" fill="none" />
      </Piece>
    </Motion>
  );
}

function Greeting(art: Art) {
  const paw = "M159 226C143 197 162 167 187 165C216 162 230 195 217 222Q211 240 186 246Q166 246 159 226Z";
  return (
    <>
      <Still {...art} />
      <Blink {...art} />
      <Piece {...art} path="M154 225Q140 170 185 164Q229 161 223 217C219 259 163 272 154 225Z"
        offset={[-72,-94]} shade={.13} />
      <Motion pivot={[197,246]} frames={[
        [0,0,0], [.23,-4,-9,-18], [.45,3,-15,23], [.68,-4,-13,-17],
        [.91,2,-12,19], [1.13,-2,-6,-9], [1.38,0,0], [6,0,0],
      ]}>
        <Piece {...art} path={paw} />
      </Motion>
    </>
  );
}

function Curls(art: Art) {
  const left = "M137 235Q128 214 148 184Q160 173 178 190C200 174 230 195 230 211Q268 204 252 247Q242 279 218 264L213 263Q169 305 152 237Z";
  const right = "M316 226Q325 201 345 210Q354 191 372 190Q381 163 409 179Q440 202 417 229L408 234Q401 283 367 278L349 266Q310 268 316 226Z";
  return (
    <>
      <Still {...art} />
      <Blink {...art} />
      <Piece {...art} path="M138 234Q124 211 145 183Q164 168 181 192Q255 185 258 223Q263 269 217 277Q149 304 138 234Z"
        offset={[-60,-102]} shade={.09} />
      <Piece {...art} path="M315 230Q325 201 343 207Q365 174 398 174Q441 177 422 223Q389 288 343 267Q306 266 315 230Z"
        offset={[108,-108]} shade={.1} />
      <Motion pivot={[184,278]} frames={[
        [0,0,0], [.28,2,-16,-7], [.56,6,-40,-14], [.72,6,-43,-15],
        [.92,5,-40,-14], [1.36,1,-9,-3], [1.58,0,0],
        [3.55,0,0], [3.85,3,-25,-8], [4.14,5,-40,-12], [4.37,5,-40,-12],
        [4.92,1,-7,-3], [5.16,0,0],
      ]}>
        <Piece {...art} path={left} />
      </Motion>
      <Motion pivot={[375,278]} frames={[
        [1.65,0,0], [1.93,-2,-16,7], [2.21,-6,-40,14], [2.37,-6,-43,15],
        [2.57,-5,-40,14], [3.01,-1,-9,3], [3.23,0,0],
        [3.55,0,0], [3.85,-3,-25,8], [4.14,-5,-40,12], [4.37,-5,-40,12],
        [4.92,-1,-7,3], [5.16,0,0],
      ]}>
        <Piece {...art} path={right} />
      </Motion>
    </>
  );
}

function Snack(art: Art) {
  const paws = "M174 281Q174 224 248 222L256 197Q276 197 282 223Q347 209 353 267Q353 304 305 294L307 323L278 330L263 315L265 278Q193 336 174 281Z";
  return (
    <>
      <Still {...art} />
      <Piece {...art} path="M262 268Q289 269 306 297Q322 326 290 330Q256 326 262 268Z"
        offset={[43,-61]} shade={.08} />
      <Motion pivot={[258,201]} frames={[
        [0,0,0], [.22,0,-11,-4], [.39,0,1,1], [.56,0,-10,-3], [.76,0,0],
        [.96,0,-12,-4], [1.2,0,0], [3,0,0], [3.22,0,-11,5],
        [3.42,0,0], [3.6,0,-9,3], [3.85,0,0],
      ]}>
        <Piece {...art} path={paws} />
      </Motion>
    </>
  );
}

function Sip(art: Art) {
  const bottle = "M278 129L299 123Q311 74 337 90Q350 104 329 123L345 143Q378 110 400 154Q410 169 392 202Q397 230 355 239Q347 239 339 223L299 173Z";
  return (
    <>
      <Piece {...art} path="M0 0H318L300 120L278 128Q279 171 311 194Q327 222 355 244L453 225L512 512H0Z" />
      <Piece {...art} path="M275 129Q324 114 369 165Q401 211 388 250Q358 256 318 226Q273 180 275 129Z"
        offset={[179,-95]} shade={.15} />
      <Motion pivot={[279,132]} frames={[
        [0,0,0], [.38,0,0,-4], [.86,0,0,-17], [1.05,0,0,-18],
        [1.4,0,0,-14], [1.7,0,0,-19], [2.2,0,0,-16], [2.76,0,0,-3], [3.05,0,0],
      ]}>
        <Piece {...art} path={bottle} />
      </Motion>
    </>
  );
}

function Nap(art: Art) {
  return (
    <>
      <Still {...art} />
      <Motion pivot={[320,306]} frames={[
        [0,0,0], [.65,0,-6,0,1,1.016], [1.17,0,-14,0,1,1.04],
        [1.5,0,-15,0,1,1.04], [2.55,0,-2,0,1,1.005], [3,0,0],
        [3.55,0,-5,0,1,1.013], [4.18,0,-13,0,1,1.035],
        [4.5,0,-14,0,1,1.036], [5.6,0,-2,0,1,1.005], [6,0,0],
      ]}>
        <Piece {...art} path="M248 112Q314 70 477 121L465 227Q365 175 315 224Q291 189 248 112Z" />
      </Motion>
      {[0, 1.1, 2.2].map(t => (
        <Motion key={t} pivot={[281,110]} frames={[
          [t,0,0,8,0,.5], [t+.42,8,-12,4,1,.74],
          [t+1.35,47,-47,-12,.92,1], [t+2.4,78,-87,8,0,1.28],
        ]}>
          <Svg width={art.size} height={art.size} viewBox="0 0 512 512" accessible={false}>
            <Path d="M269 96h26l-26 28h26" stroke={colors.green} strokeWidth={8}
              strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        </Motion>
      ))}
    </>
  );
}

function Celebration(art: Art) {
  return (
    <>
      <Motion pivot={[259,454]} frames={[
        [0,0,0,0,.15], [.46,0,0,0,.065,.62], [.81,0,0,0,.18,1.06],
        [1.11,0,0,0,.08,.76], [1.38,0,0,0,.17], [1.6,0,0,0,.14],
      ]}>
        <Svg width={art.size} height={art.size} viewBox="0 0 512 512" accessible={false}>
          <Ellipse cx={259} cy={454} rx={106} ry={14} fill={colors.shadow} />
        </Svg>
      </Motion>
      <Motion pivot={[258,407]} frames={[
        [0,0,0], [.15,0,7,-3], [.25,-3,-33,-5], [.36,-4,-59,-7],
        [.48,-4,-68,-6], [.58,-3,-63,-3], [.7,0,-39,0], [.81,1,6,2],
        [.9,3,-15,4], [1.02,5,-32,6], [1.1,6,-35,6],
        [1.22,5,-29,5], [1.37,0,5,-1], [1.52,0,-3,-2], [1.75,0,0],
        [3,0,0], [3.22,0,-18,-3], [3.32,0,-20,-3], [3.58,0,2], [3.76,0,0],
      ]}>
        <Still {...art} />
      </Motion>
      {[-1, 1].map(side => (
        <Motion key={side} pivot={[256,140]} frames={[
          [.1,side*105,0,0,0,.4], [.38,side*158,-35,side*18,1,1],
          [.83,side*199,-93,side*54,.9,.85], [1.48,side*205,-51,side*108,0,.5],
        ]}>
          <Svg width={art.size} height={art.size} viewBox="0 0 512 512" accessible={false}>
            <Path d="M256 101Q261 135 290 140Q261 145 256 179Q251 145 222 140Q251 135 256 101"
              fill={side === 1 ? colors.pink : colors.yellow} />
          </Svg>
        </Motion>
      ))}
    </>
  );
}

const gestures = { happy: Greeting, rest: Nap, train: Curls, drink: Sip, food: Snack, celebrate: Celebration };

export const Copito = React.memo(function Copito(art: Art) {
  const Gesture = gestures[art.mood];
  return (
    <Cycle size={art.size}>
      {art.mood === "celebrate" || art.mood === "rest" ? <Gesture {...art} /> : (
        <Motion pivot={[256,454]} frames={[
          [0,0,0], [.58,0,-2,-2], [1.19,0,-3,-2.5], [1.78,0,-1,-1],
          [2.55,0,0], [3.54,0,-3,2], [3.94,0,-4,2.5], [4.66,0,-2,1], [5.4,0,0],
        ]}>
          <Gesture {...art} />
        </Motion>
      )}
    </Cycle>
  );
});

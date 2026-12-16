import React from "react";
import Svg, { Circle, Ellipse } from "react-native-svg";
import { colors as c } from "./theme";

export function Daisy({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" accessible={false}>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
        <Ellipse
          key={angle}
          cx={16}
          cy={7}
          rx={3.9}
          ry={6.4}
          fill={c.cream}
          transform={`rotate(${angle} 16 16)`}
        />
      ))}
      <Circle cx={16} cy={16} r={5.2} fill={c.yellow} />
    </Svg>
  );
}

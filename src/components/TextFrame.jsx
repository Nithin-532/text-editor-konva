import React, { useEffect, useState } from "react";
import { Stage, Layer, Text } from "react-konva";
import { computeLayout } from "../engine/layout";
import { loadFont, initHarfBuzz } from "../engine/shaping";

export default function TextFrame({ width, height, documentData }) {
	const [nodes, setNodes] = useState([]);

	useEffect(() => {
		async function layoutAndRender() {
			const hb = await initHarfBuzz();
			const fontData = await loadFont("/fonts/MinionPro.otf");

			const layoutResult = await computeLayout(
				{ ...documentData, frameWidth: width, frameHeight: height },
				hb,
				fontData
			);

			console.log(layoutResult);

			setNodes(layoutResult.glyphs.map((g, i) => (
				<Text
					key={i}
					text={g.char}
					x={g.x}
					y={g.y}
					fontSize={g.fontSize}
					fontFamily={"MinionPro"} // Use the loaded font family
				/>
			)));
		}
		layoutAndRender();
	}, [width, height, documentData]);

	return (
		<Stage width={width} height={height}>
			<Layer>{nodes}</Layer>
		</Stage>
	);
}

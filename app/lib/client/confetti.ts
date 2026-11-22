import confetti from "canvas-confetti";

export function fireDeliveryConfetti() {
	const duration = 500;
	const end = Date.now() + duration;

	const frame = () => {
		confetti({
			particleCount: 3,
			angle: 60,
			spread: 55,
			origin: { x: 0, y: 0.65 },
			colors: ["#395c78", "#00b67a", "#ffd700", "#4c779b", "#70B04A"]
		});
		confetti({
			particleCount: 3,
			angle: 120,
			spread: 55,
			origin: { x: 1, y: 0.65 },
			colors: ["#395c78", "#00b67a", "#ffd700", "#4c779b", "#70B04A"]
		});

		if (Date.now() < end) requestAnimationFrame(frame);
	};

	confetti({
		particleCount: 100,
		spread: 70,
		origin: { y: 0.6 },
		colors: ["#395c78", "#00b67a", "#ffd700", "#4c779b", "#70B04A"]
	});

	frame();
}

// Test driver for route, race and rendering checks. Send actual stick inputs
// every physics tick, including between gates and on the return journey.
export function roadInput(car, { lane, slope }, offset = 0) {
  const sign = Math.sign(Math.sin(car.yaw))
  const speed = Math.abs(car.speed)
  const look = Math.min(26, Math.max(5, speed * 0.32))
  const correction = (lane(car.x) + sign * offset - car.z) * Math.min(0.06, 3 / Math.max(1, speed))
  const heading =
    (sign * Math.PI) / 2 -
    Math.atan(slope(car.x - sign * look)) +
    sign * Math.max(-0.38, Math.min(0.38, correction))
  const diff = car.yaw - heading
  return Math.atan2(Math.sin(diff), Math.cos(diff)) * (2.2 + speed * 0.072)
}

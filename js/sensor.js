class SensorSystem {
  constructor(car) {
    this.car = car;
    this.length = 230;
    this.angles = [
      -Math.PI / 2,
      -Math.PI / 3,
      -Math.PI / 5,
      -Math.PI / 10,
      0,
      Math.PI / 10,
      Math.PI / 5,
      Math.PI / 3,
      Math.PI / 2
    ];
    this.rays = [];
    this.values = Array(this.angles.length).fill(1);
  }

  update(track) {
    this.rays = this.angles.map((relativeAngle) => this.cast(relativeAngle, track));
    this.values = this.rays.map((ray) => ray.value);
  }

  cast(relativeAngle, track) {
    const angle = this.car.angle + relativeAngle;
    const start = this.car.getNose();
    const end = {
      x: start.x + Math.cos(angle) * this.length,
      y: start.y + Math.sin(angle) * this.length
    };

    let closest = null;
    for (const wall of track.wallSegments) {
      const hit = raySegmentIntersection(start, end, wall.a, wall.b);
      if (!hit) continue;
      if (!closest || hit.offset < closest.offset) closest = hit;
    }

    const finalEnd = closest || end;
    return {
      start,
      end: finalEnd,
      value: closest ? closest.offset : 1,
      hit: Boolean(closest)
    };
  }

  draw(ctx) {
    for (const ray of this.rays) {
      ctx.beginPath();
      ctx.lineWidth = 2;
      ctx.strokeStyle = ray.hit ? "#ff6558" : "#f3c74e";
      ctx.moveTo(ray.start.x, ray.start.y);
      ctx.lineTo(ray.end.x, ray.end.y);
      ctx.stroke();

      if (ray.hit) {
        ctx.beginPath();
        ctx.fillStyle = "#ff6558";
        ctx.arc(ray.end.x, ray.end.y, 4, 0, TWO_PI);
        ctx.fill();
      }
    }
  }
}

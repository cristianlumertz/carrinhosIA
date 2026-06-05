class Track {
  constructor(config) {
    this.id = config.id;
    this.name = config.name;
    this.centerline = config.centerline;
    this.width = config.width;
    this.obstacles = config.obstacles || [];
    this.start = config.start;
    this.finishRadius = config.finishRadius || 46;
    this.segmentLengths = [];
    this.cumulativeLengths = [0];
    this.totalLength = 0;
    this.prepareLengths();
    const startPoint = this.getPointAtDistance(this.width * 0.45);
    this.start = {
      x: startPoint.x,
      y: startPoint.y,
      angle: startPoint.angle
    };
    this.boundarySegments = this.buildBoundarySegments();
    this.obstacleSegments = this.obstacles.flatMap(rectSegments);
    this.wallSegments = [...this.boundarySegments, ...this.obstacleSegments];
    this.checkpointCount = config.checkpointCount || 12;
    this.checkpoints = this.buildCheckpoints();
  }

  buildBoundarySegments() {
    const offset = this.width / 2;
    const left = this.buildOffsetPolyline(offset);
    const right = this.buildOffsetPolyline(-offset);
    const segments = [];

    for (let i = 0; i < left.length - 1; i += 1) {
      segments.push({ a: left[i], b: left[i + 1] });
      segments.push({ a: right[i], b: right[i + 1] });
    }

    segments.push({ a: left[0], b: right[0] });
    segments.push({ a: left[left.length - 1], b: right[right.length - 1] });
    return segments;
  }

  buildOffsetPolyline(offset) {
    return this.centerline.map((point, index) => {
      if (index === 0) return this.offsetPoint(point, 0, offset);
      if (index === this.centerline.length - 1) return this.offsetPoint(point, index - 1, offset);

      const previous = this.offsetLine(index - 1, offset);
      const next = this.offsetLine(index, offset);
      const intersection = intersectInfiniteLines(previous.point, previous.direction, next.point, next.direction);
      return intersection || {
        x: (previous.point.x + next.point.x) / 2,
        y: (previous.point.y + next.point.y) / 2
      };
    });
  }

  offsetLine(segmentIndex, offset) {
    const a = this.centerline[segmentIndex];
    const b = this.centerline[segmentIndex + 1];
    const direction = normalize(subtract(b, a));
    const normal = { x: -direction.y, y: direction.x };
    return {
      point: add(a, scale(normal, offset)),
      direction
    };
  }

  offsetPoint(point, segmentIndex, offset) {
    const line = this.offsetLine(segmentIndex, offset);
    return add(point, subtract(line.point, this.centerline[segmentIndex]));
  }

  buildCheckpoints() {
    return Array.from({ length: this.checkpointCount }, (_, index) => {
      const progress = (index + 1) / this.checkpointCount;
      return this.getPointAtDistance(this.totalLength * progress);
    });
  }

  prepareLengths() {
    this.segmentLengths = [];
    this.cumulativeLengths = [0];
    this.totalLength = 0;
    for (let i = 0; i < this.centerline.length - 1; i += 1) {
      const length = distance(this.centerline[i], this.centerline[i + 1]);
      this.segmentLengths.push(length);
      this.totalLength += length;
      this.cumulativeLengths.push(this.totalLength);
    }
  }

  getProgress(point) {
    let best = { distance: Infinity, progress: 0, segmentIndex: 0, point: this.centerline[0] };
    for (let i = 0; i < this.centerline.length - 1; i += 1) {
      const result = distancePointToSegment(point, this.centerline[i], this.centerline[i + 1]);
      if (result.distance < best.distance) {
        best = {
          distance: result.distance,
          progress: this.cumulativeLengths[i] + result.t * this.segmentLengths[i],
          segmentIndex: i,
          point: result.point
        };
      }
    }
    return best;
  }

  getPointAtDistance(targetDistance) {
    const value = clamp(targetDistance, 0, this.totalLength);
    for (let i = 0; i < this.segmentLengths.length; i += 1) {
      const start = this.cumulativeLengths[i];
      const end = this.cumulativeLengths[i + 1];
      if (value <= end) {
        const t = (value - start) / this.segmentLengths[i];
        const a = this.centerline[i];
        const b = this.centerline[i + 1];
        const direction = normalize(subtract(b, a));
        return {
          x: lerp(a.x, b.x, t),
          y: lerp(a.y, b.y, t),
          angle: Math.atan2(direction.y, direction.x),
          segmentIndex: i
        };
      }
    }
    const last = this.centerline[this.centerline.length - 1];
    return { ...last, angle: 0, segmentIndex: this.segmentLengths.length - 1 };
  }

  isPointOnRoad(point) {
    const progress = this.getProgress(point);
    const onRoad = progress.distance <= this.width / 2 - 4;
    const inObstacle = this.obstacles.some((obstacle) => rectContainsPoint(obstacle, point));
    return onRoad && !inObstacle;
  }

  collidesWith(car) {
    const corners = car.getCorners();
    if (corners.some((corner) => !this.isPointOnRoad(corner))) return true;

    const carEdges = car.getEdges();
    for (const edge of carEdges) {
      for (const wall of this.wallSegments) {
        if (segmentIntersection(edge.a, edge.b, wall.a, wall.b)) return true;
      }
    }
    return false;
  }

  draw(ctx) {
    ctx.fillStyle = "#20252d";
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#303640";
    ctx.lineWidth = this.width;
    ctx.beginPath();
    ctx.moveTo(this.centerline[0].x, this.centerline[0].y);
    for (const point of this.centerline.slice(1)) ctx.lineTo(point.x, point.y);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = "#a3adbb";
    ctx.lineWidth = 5;
    for (const wall of this.boundarySegments) {
      ctx.beginPath();
      ctx.moveTo(wall.a.x, wall.a.y);
      ctx.lineTo(wall.b.x, wall.b.y);
      ctx.stroke();
    }

    ctx.fillStyle = "#56616f";
    for (const obstacle of this.obstacles) {
      ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
    }

    this.drawCheckpoints(ctx);
    this.drawStartAndFinish(ctx);
  }

  drawCheckpoints(ctx) {
    ctx.save();
    ctx.strokeStyle = "rgba(58, 165, 255, 0.5)";
    ctx.lineWidth = 3;
    ctx.fillStyle = "rgba(58, 165, 255, 0.85)";
    ctx.font = "bold 13px Segoe UI, sans-serif";

    this.checkpoints.forEach((point, index) => {
      const normal = { x: -Math.sin(point.angle), y: Math.cos(point.angle) };
      const a = add(point, scale(normal, -this.width / 2 + 8));
      const b = add(point, scale(normal, this.width / 2 - 8));
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.fillText(String(index + 1), point.x + 5, point.y - 5);
    });
    ctx.restore();
  }

  drawStartAndFinish(ctx) {
    const finish = this.getPointAtDistance(this.totalLength);
    ctx.save();
    ctx.translate(this.start.x, this.start.y);
    ctx.rotate(this.start.angle);
    ctx.fillStyle = "#f3c74e";
    ctx.fillRect(-24, -18, 48, 36);
    ctx.restore();

    ctx.save();
    ctx.translate(finish.x, finish.y);
    ctx.rotate(finish.angle);
    ctx.fillStyle = "#36c275";
    ctx.fillRect(-44, -this.width / 2 + 8, 88, this.width - 16);
    ctx.fillStyle = "#092416";
    ctx.font = "bold 15px Segoe UI, sans-serif";
    ctx.fillText("CHEGADA", -34, 5);
    ctx.restore();
  }
}

function intersectInfiniteLines(p, r, q, s) {
  const denominator = cross(r, s);
  if (Math.abs(denominator) < 0.000001) return null;
  const t = cross(subtract(q, p), s) / denominator;
  return add(p, scale(r, t));
}

function createObstacleRow(items, size) {
  return items.map((item) => {
    const normal = {
      x: -Math.sin(item.angle),
      y: Math.cos(item.angle)
    };
    const center = {
      x: item.x + normal.x * item.side * 18,
      y: item.y + normal.y * item.side * 18
    };
    return rect(center.x - size / 2, center.y - size / 2, size, size);
  });
}

function createTracks() {
  const tracks = [
    new Track({
      id: "track-1",
      name: "Pista 1 - Retas e curva aberta",
      width: 112,
      checkpointCount: 11,
      centerline: [
        { x: 90, y: 610 },
        { x: 420, y: 610 },
        { x: 760, y: 560 },
        { x: 940, y: 420 },
        { x: 760, y: 260 },
        { x: 420, y: 220 },
        { x: 180, y: 250 },
        { x: 280, y: 100 },
        { x: 940, y: 95 }
      ],
      start: { x: 90, y: 610, angle: 0 },
      obstacles: createObstacleRow([
        { x: 340, y: 610, angle: 0, side: -1 },
        { x: 650, y: 575, angle: -0.15, side: 1 },
        { x: 875, y: 410, angle: -0.75, side: -1 },
        { x: 620, y: 240, angle: -3.0, side: 1 },
        { x: 255, y: 238, angle: 3.0, side: -1 },
        { x: 610, y: 96, angle: 0, side: 1 }
      ], 34)
    }),
    new Track({
      id: "track-2",
      name: "Pista 2 - Chicanes",
      width: 106,
      checkpointCount: 12,
      centerline: [
        { x: 85, y: 105 },
        { x: 430, y: 100 },
        { x: 840, y: 130 },
        { x: 940, y: 275 },
        { x: 770, y: 410 },
        { x: 430, y: 360 },
        { x: 125, y: 415 },
        { x: 210, y: 585 },
        { x: 940, y: 595 }
      ],
      start: { x: 85, y: 105, angle: 0 },
      obstacles: createObstacleRow([
        { x: 330, y: 102, angle: 0, side: 1 },
        { x: 650, y: 118, angle: 0.1, side: -1 },
        { x: 910, y: 265, angle: 0.95, side: 1 },
        { x: 760, y: 405, angle: 2.4, side: -1 },
        { x: 460, y: 365, angle: -3.0, side: 1 },
        { x: 165, y: 420, angle: 2.9, side: -1 },
        { x: 520, y: 590, angle: 0, side: 1 }
      ], 32)
    }),
    new Track({
      id: "track-3",
      name: "Pista 3 - Curvas fechadas",
      width: 98,
      checkpointCount: 14,
      centerline: [
        { x: 85, y: 610 },
        { x: 310, y: 610 },
        { x: 565, y: 555 },
        { x: 860, y: 610 },
        { x: 970, y: 430 },
        { x: 735, y: 330 },
        { x: 430, y: 390 },
        { x: 155, y: 310 },
        { x: 255, y: 155 },
        { x: 560, y: 170 },
        { x: 920, y: 90 }
      ],
      start: { x: 85, y: 610, angle: 0 },
      obstacles: createObstacleRow([
        { x: 300, y: 610, angle: 0, side: -1 },
        { x: 590, y: 555, angle: 0.2, side: 1 },
        { x: 860, y: 595, angle: 0.55, side: -1 },
        { x: 900, y: 430, angle: 2.7, side: 1 },
        { x: 650, y: 345, angle: 2.95, side: -1 },
        { x: 380, y: 375, angle: -2.9, side: 1 },
        { x: 200, y: 285, angle: -1.0, side: -1 },
        { x: 520, y: 165, angle: 0.05, side: 1 }
      ], 30)
    })
  ];

  return tracks;
}

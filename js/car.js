const SENSOR_COUNT = 9;
const NETWORK_INPUTS = SENSOR_COUNT + 3;

class Car {
  constructor(track, brain = new NeuralNetwork(NETWORK_INPUTS)) {
    this.width = 20;
    this.height = 34;
    this.maxSpeed = 4.2;
    this.acceleration = 0.18;
    this.brakePower = 0.28;
    this.friction = 0.04;
    this.turnSpeed = 0.062;
    this.brain = brain;
    this.sensors = new SensorSystem(this);
    this.reset(track);
  }

  reset(track) {
    this.x = track.start.x;
    this.y = track.start.y;
    this.angle = track.start.angle;
    this.speed = 0;
    this.alive = true;
    this.completed = false;
    this.collided = false;
    this.timeAlive = 0;
    this.idleFrames = 0;
    this.noProgressFrames = 0;
    this.bestProgress = 0;
    this.progress = 0;
    this.fitness = 0;
    this.checkpointsReached = 0;
    this.sensors.update(track);
  }

  update(track) {
    if (!this.alive) return;

    this.timeAlive += 1;
    this.sensors.update(track);
    const [accelerate, brake, turnLeft, turnRight] = this.brain.predict(this.getInputs(track));

    if (accelerate > 0.5) this.speed += this.acceleration * accelerate;
    if (brake > 0.5) this.applyBrake(brake);

    if (Math.abs(this.speed) > 0.08) {
      if (turnLeft > 0.5) this.angle -= this.turnSpeed * turnLeft * Math.sign(this.speed || 1);
      if (turnRight > 0.5) this.angle += this.turnSpeed * turnRight * Math.sign(this.speed || 1);
    }

    this.speed = clamp(this.speed, -this.maxSpeed * 0.35, this.maxSpeed);
    this.applyFriction();

    const previousBest = this.bestProgress;
    this.x += Math.cos(this.angle) * this.speed;
    this.y += Math.sin(this.angle) * this.speed;

    if (track.collidesWith(this)) {
      this.alive = false;
      this.collided = true;
      this.calculateFitness(track);
      this.fitness -= 800;
      return;
    }

    const progressData = track.getProgress({ x: this.x, y: this.y });
    this.progress = progressData.progress;
    this.bestProgress = Math.max(this.bestProgress, this.progress);
    this.checkpointsReached = Math.floor((this.bestProgress / track.totalLength) * track.checkpointCount);

    if (this.bestProgress <= previousBest + 0.35) this.noProgressFrames += 1;
    else this.noProgressFrames = 0;

    if (Math.abs(this.speed) < 0.12) this.idleFrames += 1;
    else this.idleFrames = Math.max(0, this.idleFrames - 2);

    if (this.bestProgress >= track.totalLength - track.finishRadius) {
      this.completed = true;
      this.alive = false;
      this.bestProgress = track.totalLength;
    }

    if (this.noProgressFrames > 760 || this.idleFrames > 420) {
      this.alive = false;
    }

    this.calculateFitness(track);
  }

  getInputs(track) {
    const progress = track.getProgress({ x: this.x, y: this.y });
    const lookAhead = track.getPointAtDistance(progress.progress + 150);
    const targetAngle = Math.atan2(lookAhead.y - this.y, lookAhead.x - this.x);
    const angleError = normalizeAngle(targetAngle - this.angle) / Math.PI;
    const normalizedSpeed = this.speed / this.maxSpeed;
    const normalizedProgress = this.bestProgress / track.totalLength;
    return [
      ...this.sensors.values.map((value) => value * 2 - 1),
      normalizedSpeed,
      angleError,
      normalizedProgress
    ];
  }

  calculateFitness(track) {
    const normalized = this.bestProgress / track.totalLength;
    this.fitness =
      this.bestProgress * 9
      + normalized * normalized * 18000
      + this.checkpointsReached * 1200
      + this.timeAlive * 0.02
      - this.noProgressFrames * 0.8
      - this.idleFrames * 1.6;

    if (this.completed) this.fitness += 120000;
    if (this.collided) this.fitness -= 1200;
    this.fitness = Math.max(0, this.fitness);
  }

  applyBrake(power) {
    if (this.speed > 0) this.speed = Math.max(0, this.speed - this.brakePower * power);
    else this.speed = Math.min(0, this.speed + this.brakePower * power);
  }

  applyFriction() {
    if (this.speed > 0) this.speed = Math.max(0, this.speed - this.friction);
    if (this.speed < 0) this.speed = Math.min(0, this.speed + this.friction);
  }

  getNose() {
    return {
      x: this.x + Math.cos(this.angle) * (this.height / 2),
      y: this.y + Math.sin(this.angle) * (this.height / 2)
    };
  }

  getCorners() {
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    const halfW = this.width / 2;
    const halfH = this.height / 2;
    const local = [
      { x: halfH, y: halfW },
      { x: halfH, y: -halfW },
      { x: -halfH, y: -halfW },
      { x: -halfH, y: halfW }
    ];
    return local.map((point) => ({
      x: this.x + point.x * cos - point.y * sin,
      y: this.y + point.x * sin + point.y * cos
    }));
  }

  getEdges() {
    const corners = this.getCorners();
    return corners.map((corner, index) => ({
      a: corner,
      b: corners[(index + 1) % corners.length]
    }));
  }

  draw(ctx, options = {}) {
    const { best = false, showSensors = false } = options;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.fillStyle = this.completed ? "#36c275" : best ? "#f3c74e" : this.alive ? "#f3f6fb" : "#788290";
    ctx.fillRect(-this.height / 2, -this.width / 2, this.height, this.width);
    ctx.fillStyle = "#101318";
    ctx.fillRect(this.height / 2 - 8, -5, 8, 10);
    ctx.restore();

    if (showSensors) this.sensors.draw(ctx);
  }
}

const STORAGE_KEY = "carros_ia_cerebros_v1";
const TRAINING_STEPS_PER_FRAME = 6;

class Simulation {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.tracks = createTracks();
    this.trackIndex = 0;
    this.track = this.tracks[this.trackIndex];
    this.ga = new GeneticAlgorithm();
    this.cars = this.ga.createPopulation(this.track);
    this.mode = "training";
    this.running = false;
    this.frame = 0;
    this.demoCar = null;
    this.savedBrains = this.loadSavedBrains();
    this.ui = this.getUi();
    this.bindEvents();
    this.updateUi();
    this.draw();
  }

  start() {
    this.running = true;
    this.loop();
  }

  togglePause() {
    this.running = !this.running;
    if (this.running) this.loop();
    this.updateUi();
  }

  resetGeneration() {
    this.running = false;
    this.frame = 0;
    this.ga = new GeneticAlgorithm();
    this.cars = this.ga.createPopulation(this.track);
    this.demoCar = null;
    this.updateUi();
    this.draw();
  }

  setMode(mode) {
    this.running = false;
    this.mode = mode;
    if (mode === "training") {
      this.demoCar = null;
      this.cars = this.ga.createPopulation(this.track);
    } else {
      this.loadDemoCar();
    }
    this.updateUi();
    this.draw();
  }

  setTrack(index) {
    this.running = false;
    this.trackIndex = index;
    this.track = this.tracks[index];
    this.frame = 0;
    this.ga = new GeneticAlgorithm();
    this.cars = this.ga.createPopulation(this.track);
    if (this.mode === "demo") this.loadDemoCar();
    this.updateUi();
    this.draw();
  }

  update() {
    if (this.mode === "training") this.updateTraining();
    else this.updateDemo();
    this.updateUi();
  }

  updateTraining() {
    this.frame += 1;
    for (const car of this.cars) car.update(this.track);

    const ranked = this.ga.rank(this.cars, this.track);
    const best = ranked[0];

    if (best.completed) {
      this.advanceTrainingTrack(best);
      return;
    }

    const allDead = this.cars.every((car) => !car.alive);
    const timeOver = this.frame >= this.ga.maxFrames;
    if (allDead || timeOver || best.completed) {
      this.cars = this.ga.nextGeneration(this.cars, this.track);
      this.frame = 0;
    }
  }

  advanceTrainingTrack(winner) {
    const finishedTrack = this.track;
    this.saveBrainForTrack(winner.brain, winner.fitness, true);

    if (this.trackIndex >= this.tracks.length - 1) {
      this.running = false;
      this.ui.reportText.textContent = `Treinamento concluído: os carrinhos chegaram ao fim da ${finishedTrack.name} e completaram as 3 pistas.`;
      this.updateUi();
      return;
    }

    this.trackIndex += 1;
    this.track = this.tracks[this.trackIndex];
    this.frame = 0;

    for (const car of this.cars) {
      car.reset(this.track);
    }

    this.ui.reportText.textContent = `${finishedTrack.name} concluída. Avançando para ${this.track.name} com os mesmos carrinhos.`;
    this.updateUi();
  }

  updateDemo() {
    this.frame += 1;
    if (!this.demoCar) return;
    this.demoCar.update(this.track);
    this.cars = [this.demoCar];
    if (this.demoCar.completed) {
      this.running = false;
      this.ui.reportText.textContent = "Demonstração concluída: o carro chegou ao fim sem bater.";
    }
    if (!this.demoCar.alive && !this.demoCar.completed) {
      this.running = false;
      this.ui.reportText.textContent = "Demonstração falhou: o indivíduo bateu ou ficou sem progresso.";
    }
  }

  draw() {
    this.track.draw(this.ctx);
    const ranked = this.cars.length ? this.ga.rank(this.cars, this.track) : [];
    const best = ranked[0] || this.demoCar;

    for (const car of this.cars) {
      if (car !== best) car.draw(this.ctx);
    }
    if (best) best.draw(this.ctx, { best: true, showSensors: true });
  }

  loop() {
    if (!this.running) return;
    const steps = this.mode === "training" ? TRAINING_STEPS_PER_FRAME : 1;
    for (let i = 0; i < steps && this.running; i += 1) this.update();
    this.draw();
    requestAnimationFrame(() => this.loop());
  }

  saveCurrentBest() {
    const ranked = this.ga.rank(this.cars, this.track);
    const best = ranked[0];
    if (!best) return;
    this.saveBrainForTrack(best.brain, best.fitness, best.completed);
    this.ui.reportText.textContent = `Melhor indivíduo da ${this.track.name} salvo.`;
    this.updateUi();
  }

  saveBrainForTrack(brain, fitness, completed) {
    this.savedBrains[this.track.id] = {
      trackId: this.track.id,
      trackName: this.track.name,
      brain: brain.toJSON(),
      fitness,
      completed,
      savedAt: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.savedBrains));
  }

  loadDemoCar() {
    const saved = this.savedBrains[this.track.id];
    if (!saved) {
      this.demoCar = null;
      this.cars = [];
      this.ui.reportText.textContent = "Nenhum indivíduo salvo para esta pista. Treine e salve primeiro.";
      return;
    }
    this.demoCar = new Car(this.track, NeuralNetwork.fromJSON(saved.brain));
    this.cars = [this.demoCar];
    this.frame = 0;
  }

  loadSavedBrains() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
      return {};
    }
  }

  downloadJson() {
    const blob = new Blob([JSON.stringify(this.savedBrains, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "cerebros-carros-ia.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  importJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        this.savedBrains = JSON.parse(reader.result);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.savedBrains));
        this.ui.reportText.textContent = "Arquivo JSON importado com sucesso.";
        if (this.mode === "demo") this.loadDemoCar();
        this.updateUi();
        this.draw();
      } catch {
        this.ui.reportText.textContent = "Arquivo JSON inválido.";
      }
    };
    reader.readAsText(file);
  }

  async testAllTracks() {
    const results = [];
    for (let i = 0; i < this.tracks.length; i += 1) {
      const track = this.tracks[i];
      const saved = this.savedBrains[track.id];
      if (!saved) {
        results.push(`${track.name}: sem indivíduo salvo`);
        continue;
      }
      const car = new Car(track, NeuralNetwork.fromJSON(saved.brain));
      for (let frame = 0; frame < 4000 && car.alive; frame += 1) car.update(track);
      results.push(`${track.name}: ${car.completed ? "concluída" : "falhou"}`);
    }
    this.ui.reportText.textContent = results.join(" | ");
  }

  getUi() {
    return {
      trainModeBtn: document.getElementById("trainModeBtn"),
      demoModeBtn: document.getElementById("demoModeBtn"),
      trackSelect: document.getElementById("trackSelect"),
      startBtn: document.getElementById("startBtn"),
      pauseBtn: document.getElementById("pauseBtn"),
      resetBtn: document.getElementById("resetBtn"),
      saveBtn: document.getElementById("saveBtn"),
      loadBtn: document.getElementById("loadBtn"),
      downloadBtn: document.getElementById("downloadBtn"),
      importBtn: document.getElementById("importBtn"),
      importFile: document.getElementById("importFile"),
      testAllBtn: document.getElementById("testAllBtn"),
      status: document.getElementById("status"),
      generation: document.getElementById("generation"),
      alive: document.getElementById("alive"),
      fitness: document.getElementById("fitness"),
      progress: document.getElementById("progress"),
      checkpoints: document.getElementById("checkpoints"),
      savedTracks: document.getElementById("savedTracks"),
      reportText: document.getElementById("reportText")
    };
  }

  bindEvents() {
    this.ui.trainModeBtn.addEventListener("click", () => this.setMode("training"));
    this.ui.demoModeBtn.addEventListener("click", () => this.setMode("demo"));
    this.ui.trackSelect.addEventListener("change", (event) => this.setTrack(Number(event.target.value)));
    this.ui.startBtn.addEventListener("click", () => this.start());
    this.ui.pauseBtn.addEventListener("click", () => this.togglePause());
    this.ui.resetBtn.addEventListener("click", () => this.resetGeneration());
    this.ui.saveBtn.addEventListener("click", () => this.saveCurrentBest());
    this.ui.loadBtn.addEventListener("click", () => {
      this.setMode("demo");
      this.start();
    });
    this.ui.downloadBtn.addEventListener("click", () => this.downloadJson());
    this.ui.importBtn.addEventListener("click", () => this.ui.importFile.click());
    this.ui.importFile.addEventListener("change", (event) => this.importJson(event.target.files[0]));
    this.ui.testAllBtn.addEventListener("click", () => this.testAllTracks());
  }

  updateUi() {
    const ranked = this.cars.length ? this.ga.rank(this.cars, this.track) : [];
    const best = ranked[0] || this.demoCar;
    const progress = best ? best.bestProgress / this.track.totalLength : 0;
    this.ui.status.textContent = this.running ? (this.mode === "training" ? "Treinando" : "Demonstrando") : "Pausado";
    this.ui.generation.textContent = String(this.ga.generation);
    this.ui.alive.textContent = String(this.cars.filter((car) => car.alive).length);
    this.ui.fitness.textContent = best ? best.fitness.toFixed(0) : "0";
    this.ui.progress.textContent = `${Math.round(progress * 100)}%`;
    this.ui.checkpoints.textContent = best ? `${best.checkpointsReached}/${this.track.checkpointCount}` : `0/${this.track.checkpointCount}`;
    this.ui.savedTracks.textContent = `${Object.keys(this.savedBrains).length}/3`;
    this.ui.trainModeBtn.classList.toggle("active", this.mode === "training");
    this.ui.demoModeBtn.classList.toggle("active", this.mode === "demo");
    this.ui.trackSelect.value = String(this.trackIndex);
  }
}

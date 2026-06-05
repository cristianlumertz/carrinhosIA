class GeneticAlgorithm {
  constructor(options = {}) {
    this.populationSize = options.populationSize || 100;
    this.eliteSize = options.eliteSize || 8;
    this.mutationRate = options.mutationRate || 0.035;
    this.mutationStrength = options.mutationStrength || 0.16;
    this.maxFrames = options.maxFrames || 3600;
    this.generation = 1;
    this.bestEver = null;
    this.completedThisGeneration = 0;
  }

  createPopulation(track) {
    return Array.from({ length: this.populationSize }, () => new Car(track));
  }

  nextGeneration(cars, track) {
    const ranked = this.rank(cars, track);
    this.storeBest(ranked[0]);

    const nextBrains = ranked.slice(0, this.eliteSize).map((car) => car.brain.clone());
    while (nextBrains.length < this.populationSize) {
      const parentA = this.tournament(ranked).brain;
      const parentB = this.tournament(ranked).brain;
      const child = parentA
        .crossover(parentB)
        .mutate(this.mutationRate, this.mutationStrength);
      nextBrains.push(child);
    }

    this.generation += 1;
    return nextBrains.map((brain) => new Car(track, brain));
  }

  rank(cars, track) {
    for (const car of cars) car.calculateFitness(track);
    this.completedThisGeneration = cars.filter((car) => car.completed).length;
    return [...cars].sort((a, b) => b.fitness - a.fitness);
  }

  tournament(ranked) {
    let best = null;
    for (let i = 0; i < 4; i += 1) {
      const contender = ranked[Math.floor(Math.random() * ranked.length)];
      if (!best || contender.fitness > best.fitness) best = contender;
    }
    return best;
  }

  storeBest(car) {
    if (!this.bestEver || car.fitness > this.bestEver.fitness) {
      this.bestEver = {
        brain: car.brain.clone(),
        fitness: car.fitness,
        progress: car.bestProgress,
        checkpoints: car.checkpointsReached,
        completed: car.completed,
        generation: this.generation
      };
    }
  }
}

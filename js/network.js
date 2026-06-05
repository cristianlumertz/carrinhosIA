class NeuralNetwork {
  constructor(inputCount, hiddenCount = 14, outputCount = 4) {
    this.inputCount = inputCount;
    this.hiddenCount = hiddenCount;
    this.outputCount = outputCount;
    this.inputHidden = NeuralNetwork.createMatrix(hiddenCount, inputCount, () => randomBetween(-1, 1));
    this.hiddenOutput = NeuralNetwork.createMatrix(outputCount, hiddenCount, () => randomBetween(-1, 1));
    this.hiddenBias = NeuralNetwork.createMatrix(hiddenCount, 1, () => randomBetween(-1, 1));
    this.outputBias = NeuralNetwork.createMatrix(outputCount, 1, () => randomBetween(-1, 1));
    this.outputBias[0][0] = 0.8;
    this.outputBias[1][0] = -0.35;
  }

  predict(inputs) {
    const inputColumn = inputs.map((value) => [clamp(value, -1, 1)]);
    const hidden = NeuralNetwork.add(
      NeuralNetwork.multiply(this.inputHidden, inputColumn),
      this.hiddenBias
    ).map((row) => [Math.tanh(row[0])]);

    return NeuralNetwork.add(
      NeuralNetwork.multiply(this.hiddenOutput, hidden),
      this.outputBias
    ).map((row) => sigmoid(row[0]));
  }

  clone() {
    const clone = new NeuralNetwork(this.inputCount, this.hiddenCount, this.outputCount);
    clone.inputHidden = NeuralNetwork.cloneMatrix(this.inputHidden);
    clone.hiddenOutput = NeuralNetwork.cloneMatrix(this.hiddenOutput);
    clone.hiddenBias = NeuralNetwork.cloneMatrix(this.hiddenBias);
    clone.outputBias = NeuralNetwork.cloneMatrix(this.outputBias);
    return clone;
  }

  crossover(other) {
    const child = new NeuralNetwork(this.inputCount, this.hiddenCount, this.outputCount);
    child.inputHidden = crossoverMatrix(this.inputHidden, other.inputHidden);
    child.hiddenOutput = crossoverMatrix(this.hiddenOutput, other.hiddenOutput);
    child.hiddenBias = crossoverMatrix(this.hiddenBias, other.hiddenBias);
    child.outputBias = crossoverMatrix(this.outputBias, other.outputBias);
    return child;
  }

  mutate(rate = 0.03, strength = 0.18) {
    this.inputHidden = mutateMatrix(this.inputHidden, rate, strength);
    this.hiddenOutput = mutateMatrix(this.hiddenOutput, rate, strength);
    this.hiddenBias = mutateMatrix(this.hiddenBias, rate, strength);
    this.outputBias = mutateMatrix(this.outputBias, rate, strength);
    return this;
  }

  toJSON() {
    return {
      inputCount: this.inputCount,
      hiddenCount: this.hiddenCount,
      outputCount: this.outputCount,
      inputHidden: this.inputHidden,
      hiddenOutput: this.hiddenOutput,
      hiddenBias: this.hiddenBias,
      outputBias: this.outputBias
    };
  }

  static fromJSON(data) {
    const network = new NeuralNetwork(data.inputCount, data.hiddenCount, data.outputCount);
    network.inputHidden = NeuralNetwork.cloneMatrix(data.inputHidden);
    network.hiddenOutput = NeuralNetwork.cloneMatrix(data.hiddenOutput);
    network.hiddenBias = NeuralNetwork.cloneMatrix(data.hiddenBias);
    network.outputBias = NeuralNetwork.cloneMatrix(data.outputBias);
    return network;
  }

  static createMatrix(rows, cols, fill) {
    return Array.from({ length: rows }, () => Array.from({ length: cols }, fill));
  }

  static cloneMatrix(matrix) {
    return matrix.map((row) => [...row]);
  }

  static multiply(a, b) {
    return a.map((row) => (
      b[0].map((_, col) => row.reduce((sum, value, rowIndex) => sum + value * b[rowIndex][col], 0))
    ));
  }

  static add(a, b) {
    return a.map((row, rowIndex) => row.map((value, colIndex) => value + b[rowIndex][colIndex]));
  }
}

function sigmoid(value) {
  return 1 / (1 + Math.exp(-value));
}

function crossoverMatrix(a, b) {
  return a.map((row, rowIndex) => row.map((value, colIndex) => (
    Math.random() < 0.5 ? value : b[rowIndex][colIndex]
  )));
}

function mutateMatrix(matrix, rate, strength) {
  return matrix.map((row) => row.map((value) => {
    if (Math.random() > rate) return value;
    return clamp(value + randomGaussian() * strength, -3, 3);
  }));
}

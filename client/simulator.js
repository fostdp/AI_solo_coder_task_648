class MEMSDoF2Dynamics {
  constructor(params = {}) {
    this.mass = params.mass || 1e-6;
    
    this.stiffnessMatrix = [
      [params.kxx || 100, params.kxy || 0],
      [params.kyx || 0, params.kyy || 100]
    ];
    
    this.dampingMatrix = [
      [params.cxx || 1e-3, params.cxy || 0],
      [params.cyx || 0, params.cyy || 1e-3]
    ];
    
    this.driveForce = { amplitude: params.driveAmplitude || 1e-6, frequency: params.driveFreq || 1000 };
    this.angularVelocity = params.angularVelocity || 0;
    
    this.displacement = [params.x0 || 0, params.y0 || 0];
    this.velocity = [params.vx0 || 0, params.vy0 || 0];
    
    this.time = 0;
    this.sampleRate = params.sampleRate || 10000;
  }
  
  getStiffness(x, y) {
    const kxx = this.stiffnessMatrix[0][0];
    const kxy = this.stiffnessMatrix[0][1];
    const kyx = this.stiffnessMatrix[1][0];
    const kyy = this.stiffnessMatrix[1][1];
    
    return [
      -(kxx * x + kxy * y),
      -(kyx * x + kyy * y)
    ];
  }
  
  getDamping(vx, vy) {
    const cxx = this.dampingMatrix[0][0];
    const cxy = this.dampingMatrix[0][1];
    const cyx = this.dampingMatrix[1][0];
    const cyy = this.dampingMatrix[1][1];
    
    return [
      -(cxx * vx + cxy * vy),
      -(cyx * vx + cyy * vy)
    ];
  }
  
  getCoriolis(vx, vy) {
    return [
      2 * this.mass * this.angularVelocity * vy,
      -2 * this.mass * this.angularVelocity * vx
    ];
  }
  
  getDriveForce(t) {
    const omega = 2 * Math.PI * this.driveForce.frequency;
    return [this.driveForce.amplitude * Math.sin(omega * t), 0];
  }
  
  step(dt) {
    const [x, y] = this.displacement;
    const [vx, vy] = this.velocity;
    
    const f_spring = this.getStiffness(x, y);
    const f_damping = this.getDamping(vx, vy);
    const f_coriolis = this.getCoriolis(vx, vy);
    const f_drive = this.getDriveForce(this.time);
    
    const ax = (f_drive[0] + f_spring[0] + f_damping[0] + f_coriolis[0]) / this.mass;
    const ay = (f_drive[1] + f_spring[1] + f_damping[1] + f_coriolis[1]) / this.mass;
    
    this.velocity[0] += ax * dt;
    this.velocity[1] += ay * dt;
    this.displacement[0] += this.velocity[0] * dt;
    this.displacement[1] += this.velocity[1] * dt;
    this.time += dt;
    
    return {
      displacement: [...this.displacement],
      velocity: [...this.velocity],
      acceleration: [ax, ay],
      forces: {
        spring: f_spring,
        damping: f_damping,
        coriolis: f_coriolis,
        drive: f_drive
      }
    };
  }
  
  getEigenfrequencies() {
    const kxx = this.stiffnessMatrix[0][0];
    const kxy = this.stiffnessMatrix[0][1];
    const kyx = this.stiffnessMatrix[1][0];
    const kyy = this.stiffnessMatrix[1][1];
    
    const trace = kxx + kyy;
    const det = kxx * kyy - kxy * kyx;
    
    const omega1_sq = (trace / 2 + Math.sqrt(Math.pow(trace / 2, 2) - det)) / this.mass;
    const omega2_sq = (trace / 2 - Math.sqrt(Math.pow(trace / 2, 2) - det)) / this.mass;
    
    return [
      Math.sqrt(Math.max(0, omega1_sq)) / (2 * Math.PI),
      Math.sqrt(Math.max(0, omega2_sq)) / (2 * Math.PI)
    ];
  }
  
  reset() {
    this.displacement = [0, 0];
    this.velocity = [0, 0];
    this.time = 0;
  }
}

class ThermoelasticDamping {
  constructor(params = {}) {
    this.temperature = params.temperature || 300;
    this.thermalConductivity = params.thermalConductivity || 150;
    this.specificHeat = params.specificHeat || 700;
    this.density = params.density || 2330;
    this.beamWidth = params.beamWidth || 10e-6;
    this.youngsModulus = params.youngsModulus || 169e9;
    this.thermalExpansion = params.thermalExpansion || 2.6e-6;
  }
  
  getDampingCoefficient(frequency, amplitude) {
    const omega = 2 * Math.PI * frequency;
    const kappa = this.thermalConductivity / (this.density * this.specificHeat);
    const tau = Math.pow(this.beamWidth, 2) / (kappa * Math.PI * Math.PI);
    const E = this.youngsModulus;
    const alpha = this.thermalExpansion;
    const T0 = this.temperature;
    const rho = this.density;
    const Cp = this.specificHeat;
    
    const f_tau = omega * tau / (1 + Math.pow(omega * tau, 2));
    const Q_inverse = (E * alpha * alpha * T0 * f_tau) / (rho * Cp);
    
    const c_thermoelastic = this.beamWidth * amplitude * Q_inverse * rho * omega;
    
    return {
      Q: 1 / Math.max(Q_inverse, 1e-15),
      dampingCoeff: c_thermoelastic,
      relaxationTime: tau
    };
  }
  
  getTotalDamping(mechanicalDamping, frequency, amplitude) {
    const ted = this.getDampingCoefficient(frequency, amplitude);
    return {
      mechanical: mechanicalDamping,
      thermoelastic: ted.dampingCoeff,
      total: mechanicalDamping + ted.dampingCoeff,
      qualityFactor: 1 / (1 / (this.mass * omega_nat / mechanicalDamping) + 1 / ted.Q)
    };
  }
}

class ElectrostaticStiffness {
  constructor(params = {}) {
    this.numFingers = params.numFingers || 100;
    this.overlapLength = params.overlapLength || 50e-6;
    this.gap = params.gap || 2e-6;
    this.fingerThickness = params.fingerThickness || 20e-6;
    this.driveVoltage = params.driveVoltage || 5;
    this.dcBias = params.dcBias || 0;
    this.permittivity = 8.854e-12;
  }
  
  getCapacitance(x, y) {
    const epsilon = this.permittivity;
    const A = this.numFingers * this.overlapLength * this.fingerThickness;
    const d = this.gap - x;
    
    if (d <= 0) return Infinity;
    return epsilon * A / d;
  }
  
  getElectrostaticForce(x, y, vAc, vDc) {
    const epsilon = this.permittivity;
    const A = this.numFingers * this.overlapLength * this.fingerThickness;
    const d = this.gap - x;
    
    if (d <= 0 || d > this.gap * 10) return [0, 0];
    
    const vTotal = vDc + vAc;
    const forceX = 0.5 * epsilon * A * vTotal * vTotal / (d * d);
    
    return [forceX, 0];
  }
  
  getStiffnessReduction(x, vDc) {
    const epsilon = this.permittivity;
    const A = this.numFingers * this.overlapLength * this.fingerThickness;
    const d = this.gap - x;
    
    if (d <= 0) return 0;
    
    const k_electrostatic = -epsilon * A * vDc * vDc / (d * d * d);
    return k_electrostatic;
  }
  
  getEffectiveStiffness(mechanicalStiffness, x, vDc) {
    const k_es = this.getStiffnessReduction(x, vDc);
    return mechanicalStiffness + k_es;
  }
  
  getPullInVoltage(mechanicalStiffness) {
    const k = mechanicalStiffness;
    const epsilon = this.permittivity;
    const A = this.numFingers * this.overlapLength * this.fingerThickness;
    const g0 = this.gap;
    
    return Math.sqrt(8 * k * Math.pow(g0, 3) / (27 * epsilon * A));
  }
}

class MEMSGyroscope {
  constructor(params = {}) {
    this.dynamics = new MEMSDoF2Dynamics({
      mass: params.mass || 1e-6,
      kxx: params.kxx || 100,
      kyy: params.kyy || 100,
      kxy: params.kxy || 0.01,
      kyx: params.kyx || 0.01,
      cxx: params.cxx || 1e-3,
      cyy: params.cyy || 1e-3,
      driveFreq: params.driveFreq || 1000,
      driveAmplitude: params.driveAmplitude || 1e-3
    });
    
    this.ted = new ThermoelasticDamping({
      temperature: params.temperature || 300,
      beamWidth: params.beamWidth || 10e-6
    });
    
    this.electrostatics = new ElectrostaticStiffness({
      numFingers: params.numFingers || 100,
      gap: params.gap || 2e-6,
      dcBias: params.dcBias || 0
    });
    
    this.compensationGain = params.compensationGain || 0;
    this.angularVelocity = params.angularVelocity || 0;
    this.driveFreq = params.driveFreq || 1000;
    
    this.quadratureError = 0;
    this.driveAmplitude = 0;
    this.senseAmplitude = 0;
    
    this.spectrumBuffer = [];
    this.spectrumBufferSize = 1024;
    this.ampHistory = { drive: [], sense: [] };
    this.ampWindowSize = 100;
    
    this.time = 0;
  }
  
  setParameters(params) {
    if (params.driveFreq !== undefined) {
      this.driveFreq = params.driveFreq;
      this.dynamics.driveForce.frequency = params.driveFreq;
    }
    if (params.angularVelocity !== undefined) {
      this.angularVelocity = params.angularVelocity;
      this.dynamics.angularVelocity = params.angularVelocity;
    }
    if (params.damping !== undefined) {
      this.dynamics.dampingMatrix[0][0] = params.damping;
      this.dynamics.dampingMatrix[1][1] = params.damping;
    }
    if (params.stiffness !== undefined) {
      const k_es = this.electrostatics.getStiffnessReduction(0, this.electrostatics.dcBias);
      this.dynamics.stiffnessMatrix[0][0] = params.stiffness + k_es;
      this.dynamics.stiffnessMatrix[1][1] = params.stiffness + k_es;
    }
    if (params.mass !== undefined) {
      this.dynamics.mass = params.mass;
    }
    if (params.couplingRatio !== undefined) {
      const k = this.dynamics.stiffnessMatrix[0][0];
      this.dynamics.stiffnessMatrix[0][1] = k * params.couplingRatio;
      this.dynamics.stiffnessMatrix[1][0] = k * params.couplingRatio;
    }
    if (params.compensationGain !== undefined) {
      this.compensationGain = params.compensationGain;
    }
    if (params.dcBias !== undefined) {
      this.electrostatics.dcBias = params.dcBias;
    }
    if (params.temperature !== undefined) {
      this.ted.temperature = params.temperature;
    }
  }
  
  getQualityFactor() {
    const k = this.dynamics.stiffnessMatrix[0][0];
    const m = this.dynamics.mass;
    const c = this.dynamics.dampingMatrix[0][0];
    const omega_nat = Math.sqrt(k / m);
    return (m * omega_nat) / c;
  }
  
  getEigenfrequencies() {
    return this.dynamics.getEigenfrequencies();
  }
  
  step(dt) {
    const driveVoltage = Math.sin(2 * Math.PI * this.driveFreq * this.time) * this.electrostatics.driveVoltage;
    const [x, y] = this.dynamics.displacement;
    
    const [f_es_x, f_es_y] = this.electrostatics.getElectrostaticForce(x, y, driveVoltage, this.electrostatics.dcBias);
    
    const ted_result = this.ted.getDampingCoefficient(this.driveFreq, Math.abs(x));
    const c_ted = ted_result.dampingCoeff;
    
    const c_mech = this.dynamics.dampingMatrix[0][0];
    const c_total = c_mech + c_ted;
    
    const originalDamping = [...this.dynamics.dampingMatrix];
    this.dynamics.dampingMatrix[0][0] = c_total;
    this.dynamics.dampingMatrix[1][1] = c_total;
    
    const f_compensation = [
      -this.compensationGain * x,
      -this.compensationGain * y
    ];
    
    const result = this.dynamics.step(dt);
    
    result.forces.electrostatic = [f_es_x, f_es_y];
    result.forces.compensation = f_compensation;
    
    this.dynamics.displacement[0] += f_compensation[0] / this.dynamics.mass * dt * dt;
    this.dynamics.displacement[1] += f_compensation[1] / this.dynamics.mass * dt * dt;
    
    this.dynamics.dampingMatrix = originalDamping;
    
    this.ampHistory.drive.push(Math.abs(this.dynamics.displacement[0]));
    this.ampHistory.sense.push(Math.abs(this.dynamics.displacement[1]));
    
    if (this.ampHistory.drive.length > this.ampWindowSize) {
      this.ampHistory.drive.shift();
      this.ampHistory.sense.shift();
      
      this.driveAmplitude = Math.max(...this.ampHistory.drive);
      this.senseAmplitude = Math.max(...this.ampHistory.sense);
    }
    
    const k_coupling = this.dynamics.stiffnessMatrix[0][1];
    const couplingError = (k_coupling / this.dynamics.stiffnessMatrix[0][0]) * this.driveAmplitude;
    this.quadratureError = couplingError * (1 - this.compensationGain);
    
    this.spectrumBuffer.push({
      time: this.time,
      drive: this.dynamics.displacement[0],
      sense: this.dynamics.displacement[1]
    });
    if (this.spectrumBuffer.length > this.spectrumBufferSize) {
      this.spectrumBuffer.shift();
    }
    
    this.time += dt;
    
    const sensitivity = this.angularVelocity > 0.01 ? 
      (this.senseAmplitude - Math.abs(this.quadratureError)) / this.angularVelocity : 0;
    
    return {
      displacement: [...this.dynamics.displacement],
      velocity: [...this.dynamics.velocity],
      driveAmplitude: this.driveAmplitude,
      senseAmplitude: this.senseAmplitude,
      sensitivity: sensitivity,
      qualityFactor: this.getQualityFactor(),
      quadratureError: this.quadratureError,
      eigenfrequencies: this.getEigenfrequencies(),
      thermoelastic: ted_result,
      electrostatic: {
        force: [f_es_x, f_es_y],
        stiffnessReduction: this.electrostatics.getStiffnessReduction(x, this.electrostatics.dcBias)
      }
    };
  }
  
  computeSpectrum() {
    if (this.spectrumBuffer.length < 64) {
      return { drive: [], sense: [], frequencies: [], drivePeakFreq: 0, sensePeakFreq: 0 };
    }
    
    const N = Math.min(this.spectrumBuffer.length, 256);
    const driveSignal = new Array(N).fill(0);
    const senseSignal = new Array(N).fill(0);
    
    for (let i = 0; i < N; i++) {
      const idx = this.spectrumBuffer.length - N + i;
      const window = 0.5 * (1 - Math.cos(2 * Math.PI * i / (N - 1)));
      driveSignal[i] = this.spectrumBuffer[idx].drive * window;
      senseSignal[i] = this.spectrumBuffer[idx].sense * window;
    }
    
    const driveFFT = this.simpleFFT(driveSignal);
    const senseFFT = this.simpleFFT(senseSignal);
    
    const frequencies = [];
    const driveSpectrum = [];
    const senseSpectrum = [];
    const sampleRate = 10000;
    
    const freqStep = sampleRate / N;
    for (let i = 0; i < N / 2; i++) {
      frequencies.push(i * freqStep);
      driveSpectrum.push(Math.sqrt(driveFFT.re[i] * driveFFT.re[i] + driveFFT.im[i] * driveFFT.im[i]));
      senseSpectrum.push(Math.sqrt(senseFFT.re[i] * senseFFT.re[i] + senseFFT.im[i] * senseFFT.im[i]));
    }
    
    return {
      frequencies: frequencies,
      drive: driveSpectrum,
      sense: senseSpectrum,
      drivePeakFreq: this.findPeakFrequency(frequencies, driveSpectrum),
      sensePeakFreq: this.findPeakFrequency(frequencies, senseSpectrum)
    };
  }
  
  simpleFFT(signal) {
    const N = signal.length;
    const re = new Array(N).fill(0);
    const im = new Array(N).fill(0);
    
    for (let k = 0; k < N; k++) {
      for (let n = 0; n < N; n++) {
        const angle = -2 * Math.PI * k * n / N;
        re[k] += signal[n] * Math.cos(angle);
        im[k] += signal[n] * Math.sin(angle);
      }
    }
    return { re, im };
  }
  
  findPeakFrequency(frequencies, spectrum) {
    let maxVal = 0;
    let maxIdx = 0;
    
    for (let i = 1; i < spectrum.length - 1; i++) {
      if (spectrum[i] > maxVal && spectrum[i] > spectrum[i-1] && spectrum[i] > spectrum[i+1]) {
        maxVal = spectrum[i];
        maxIdx = i;
      }
    }
    return maxIdx > 0 ? frequencies[maxIdx] : 0;
  }
  
  getState() {
    return {
      displacement: [...this.dynamics.displacement],
      velocity: [...this.dynamics.velocity],
      driveAmplitude: this.driveAmplitude,
      senseAmplitude: this.senseAmplitude,
      qualityFactor: this.getQualityFactor(),
      quadratureError: this.quadratureError,
      eigenfrequencies: this.getEigenfrequencies()
    };
  }
  
  reset() {
    this.dynamics.reset();
    this.time = 0;
    this.driveAmplitude = 0;
    this.senseAmplitude = 0;
    this.quadratureError = 0;
    this.spectrumBuffer = [];
    this.ampHistory = { drive: [], sense: [] };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MEMSGyroscope, MEMSDoF2Dynamics, ThermoelasticDamping, ElectrostaticStiffness };
}

const { MEMSGyroscope } = require('../client/simulator.js');

class GyroPerformanceTester {
  constructor(params = {}) {
    this.params = {
      mass: params.mass || 1e-6,
      kxx: params.kxx || 100,
      kyy: params.kyy || 100,
      kxy: params.kxy || 0.01,
      kyx: params.kyx || 0.01,
      cxx: params.cxx || 1e-3,
      cyy: params.cyy || 1e-3,
      driveFreq: params.driveFreq || 1000,
      driveAmplitude: params.driveAmplitude || 1e-6,
      temperature: params.temperature || 300,
      beamWidth: params.beamWidth || 10e-6,
      dcBias: params.dcBias || 0,
      compensationGain: params.compensationGain || 0
    };
    
    this.results = {};
  }
  
  createGyroscope(overrides = {}) {
    return new MEMSGyroscope({ ...this.params, ...overrides });
  }
  
  runSimulation(gyro, duration = 0.05, dt = 1e-5) {
    const steps = Math.floor(duration / dt);
    for (let i = 0; i < steps; i++) {
      gyro.step(dt);
    }
    return gyro.getState();
  }
  
  runFullTest() {
    console.log('开始MEMS陀螺仪性能测试...\n');
    
    const results = {
      timestamp: new Date().toISOString(),
      tests: {}
    };
    
    results.tests.frequencyResponse = this.testFrequencyResponse();
    results.tests.linearity = this.testLinearity();
    results.tests.crossAxisSensitivity = this.testCrossAxisSensitivity();
    results.tests.temperatureEffect = this.testTemperatureEffect();
    results.tests.voltageEffect = this.testVoltageEffect();
    results.tests.noiseDensity = this.testNoiseDensity();
    results.tests.biasStability = this.testBiasStability();
    
    results.overallScore = this.calculateOverallScore(results.tests);
    
    console.log('\n测试完成!');
    console.log(`综合评分: ${results.overallScore.toFixed(1)}/100\n`);
    
    return results;
  }
  
  testFrequencyResponse() {
    console.log('【1】频率响应测试');
    
    const frequencies = [];
    const amplitudes = [];
    
    const baseFreq = 500;
    const endFreq = 2500;
    const step = 50;
    
    for (let freq = baseFreq; freq <= endFreq; freq += step) {
      const gyro = this.createGyroscope({ driveFreq: freq });
      
      gyro.reset();
      this.runSimulation(gyro, 0.02);
      
      const state = gyro.getState();
      frequencies.push(freq);
      amplitudes.push(state.driveAmplitude);
      
      console.log(`  ${freq}Hz: 振幅=${state.driveAmplitude.toExponential(4)}m`);
    }
    
    const maxAmp = Math.max(...amplitures);
    const maxIdx = amplitudes.indexOf(maxAmp);
    const resonantFreq = frequencies[maxIdx];
    
    const halfPower = maxAmp / Math.sqrt(2);
    let lowerFreq = frequencies[0];
    let upperFreq = frequencies[frequencies.length - 1];
    
    for (let i = maxIdx; i > 0; i--) {
      if (amplitures[i] < halfPower) {
        lowerFreq = frequencies[i];
        break;
      }
    }
    for (let i = maxIdx; i < frequencies.length - 1; i++) {
      if (amplitures[i] < halfPower) {
        upperFreq = frequencies[i];
        break;
      }
    }
    
    const bandwidth = upperFreq - lowerFreq;
    
    console.log(`  谐振频率: ${resonantFreq}Hz`);
    console.log(`  3dB带宽: ${bandwidth}Hz (${lowerFreq}-${upperFreq}Hz)`);
    
    return {
      frequencies,
      amplitudes,
      resonantFreq,
      bandwidth,
      qualityFactor: resonantFreq / bandwidth,
      peakAmplitude: maxAmp
    };
  }
  
  testLinearity() {
    console.log('\n【2】输入输出线性度测试');
    
    const gyro = this.createGyroscope();
    const deg2rad = Math.PI / 180;
    
    const angularVelocities = [];
    const senseDisplacements = [];
    
    for (let deg = 0; deg <= 300; deg += 30) {
      const omega = deg * deg2rad;
      gyro.setParameters({ angularVel: omega });
      gyro.reset();
      this.runSimulation(gyro, 0.03);
      
      const state = gyro.getState();
      angularVelocities.push(omega);
      senseDisplacements.push(state.senseAmplitude);
      
      console.log(`  ${deg}°/s (${omega.toFixed(2)}rad/s): 检测位移=${state.senseAmplitude.toExponential(4)}m`);
    }
    
    const nonZero = angularVelocities.filter((_, i) => i > 0);
    const nonZeroDisp = senseDisplacements.filter((_, i) => i > 0);
    
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
    for (let i = 0; i < nonZero.length; i++) {
      sumX += nonZero[i];
      sumY += nonZeroDisp[i];
      sumXY += nonZero[i] * nonZeroDisp[i];
      sumX2 += nonZero[i] * nonZero[i];
    }
    const n = nonZero.length;
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    
    let ssTot = 0, ssRes = 0;
    const yMean = sumY / n;
    for (let i = 0; i < n; i++) {
      const yPred = slope * nonZero[i] + intercept;
      ssTot += Math.pow(nonZeroDisp[i] - yMean, 2);
      ssRes += Math.pow(nonZeroDisp[i] - yPred, 2);
    }
    const rSquared = 1 - ssRes / ssTot;
    
    const sensitivity = slope;
    
    console.log(`  灵敏度: ${sensitivity.toExponential(4)} m/(rad/s)`);
    console.log(`  线性度 R²: ${rSquared.toFixed(6)}`);
    
    return {
      angularVelocities,
      senseDisplacements,
      sensitivity,
      rSquared,
      scaleFactor: slope,
      nonLinearity: (1 - rSquared) * 100
    };
  }
  
  testCrossAxisSensitivity() {
    console.log('\n【3】交叉轴灵敏度测试');
    
    const gyro = this.createGyroscope({ kxy: 0, kyx: 0 });
    
    gyro.setParameters({ angularVel: 0 });
    gyro.reset();
    this.runSimulation(gyro, 0.03);
    const stateNoCoupling = gyro.getState();
    
    const gyroCoupled = this.createGyroscope({ kxy: 0.05, kyx: 0.05 });
    gyroCoupled.setParameters({ angularVel: 0 });
    gyroCoupled.reset();
    this.runSimulation(gyroCoupled, 0.03);
    const stateCoupled = gyroCoupled.getState();
    
    const crossAxisSensitivity = stateCoupled.quadratureError / stateCoupled.driveAmplitude;
    
    console.log(`  无耦合正交误差: ${stateNoCoupling.quadratureError.toExponential(4)}m`);
    console.log(`  有耦合正交误差: ${stateCoupled.quadratureError.toExponential(4)}m`);
    console.log(`  交叉轴灵敏度: ${(crossAxisSensitivity * 100).toFixed(2)}%`);
    
    return {
      noCouplingError: stateNoCoupling.quadratureError,
      coupledError: stateCoupled.quadratureError,
      crossAxisSensitivity,
      ratio: crossAxisSensitivity * 100
    };
  }
  
  testTemperatureEffect() {
    console.log('\n【4】温度效应测试');
    
    const temperatures = [200, 250, 300, 350, 400, 450];
    const results = [];
    
    for (const temp of temperatures) {
      const gyro = this.createGyroscope({ temperature: temp });
      gyro.reset();
      this.runSimulation(gyro, 0.02);
      
      const state = gyro.getState();
      const ted = gyro.ted.getDampingCoefficient(this.params.driveFreq, state.driveAmplitude);
      
      results.push({
        temperature: temp,
        qualityFactor: state.qualityFactor,
        tedQualityFactor: ted.Q,
        driveAmplitude: state.driveAmplitude
      });
      
      console.log(`  ${temp}K: Q=${state.qualityFactor.toFixed(1)}, TED_Q=${ted.Q.toFixed(0)}`);
    }
    
    const tempCoeff = (results[results.length - 1].qualityFactor - results[0].qualityFactor) / 
                     (results[results.length - 1].temperature - results[0].temperature);
    
    console.log(`  温度系数: ${tempCoeff.toExponential(4)} Q/K`);
    
    return {
      temperatures,
      results,
      temperatureCoefficient: tempCoeff
    };
  }
  
  testVoltageEffect() {
    console.log('\n【5】电压效应测试');
    
    const voltages = [0, 2, 4, 6, 8, 10];
    const results = [];
    
    for (const v of voltages) {
      const gyro = this.createGyroscope({ dcBias: v });
      gyro.reset();
      this.runSimulation(gyro, 0.02);
      
      const state = gyro.getState();
      const kReduction = gyro.electrostatics.getStiffnessReduction(0, v);
      const effectiveK = this.params.kxx + kReduction;
      const naturalFreq = Math.sqrt(effectiveK / this.params.mass) / (2 * Math.PI);
      
      results.push({
        voltage: v,
        stiffnessReduction: kReduction,
        effectiveStiffness: effectiveK,
        naturalFrequency: naturalFreq,
        eigenfrequencies: state.eigenfrequencies
      });
      
      console.log(`  ${v}V: Δk=${kReduction.toFixed(4)}N/m, f_nat=${naturalFreq.toFixed(1)}Hz`);
    }
    
    const pullInVoltage = this.createGyroscope().electrostatics.getPullInVoltage(this.params.kxx);
    console.log(`  吸合电压: ${pullInVoltage.toFixed(2)}V`);
    
    return {
      voltages,
      results,
      pullInVoltage,
      voltageCoefficient: (results[results.length - 1].naturalFrequency - results[0].naturalFrequency) / 10
    };
  }
  
  testNoiseDensity() {
    console.log('\n【6】噪声密度估算');
    
    const gyro = this.createGyroscope();
    gyro.setParameters({ angularVel: 0 });
    
    const samples = 1000;
    const dt = 1e-5;
    const displacements = [];
    
    for (let i = 0; i < samples; i++) {
      gyro.step(dt);
      if (i > samples / 2) {
        displacements.push(gyro.dynamics.displacement[1]);
      }
    }
    
    const mean = displacements.reduce((a, b) => a + b, 0) / displacements.length;
    const variance = displacements.reduce((sum, d) => sum + Math.pow(d - mean, 2), 0) / displacements.length;
    const stdDev = Math.sqrt(variance);
    
    const noiseDensity = stdDev / Math.sqrt(1 / (dt * samples));
    
    console.log(`  标准差: ${stdDev.toExponential(4)}m`);
    console.log(`  噪声密度: ${noiseDensity.toExponential(4)} m/√Hz`);
    
    return {
      mean,
      stdDev,
      variance,
      noiseDensity,
      samples: displacements.length,
      sampleRate: 1 / dt
    };
  }
  
  testBiasStability() {
    console.log('\n【7】零偏稳定性测试');
    
    const gyro = this.createGyroscope();
    gyro.setParameters({ angularVel: 0 });
    
    const testDuration = 0.1;
    const dt = 1e-5;
    const samples = Math.floor(testDuration / dt);
    
    const outputs = [];
    
    for (let i = 0; i < samples; i++) {
      gyro.step(dt);
      if (i % 10 === 0) {
        const state = gyro.getState();
        outputs.push(state.senseAmplitude);
      }
    }
    
    const allanVariances = [];
    for (let m = 1; m <= Math.floor(outputs.length / 10); m *= 2) {
      const clusters = Math.floor(outputs.length / m);
      let sum = 0;
      for (let i = 0; i < clusters - 1; i++) {
        const avg1 = outputs.slice(i * m, (i + 1) * m).reduce((a, b) => a + b, 0) / m;
        const avg2 = outputs.slice((i + 1) * m, (i + 2) * m).reduce((a, b) => a + b, 0) / m;
        sum += Math.pow(avg2 - avg1, 2);
      }
      allanVariances.push({
        tau: m * dt * 10,
        variance: sum / (2 * (clusters - 1))
      });
    }
    
    const minVariance = allanVariances.reduce((min, v) => v.variance < min.variance ? v : min, allanVariances[0]);
    const biasStability = Math.sqrt(minVariance.variance);
    
    console.log(`  Allan方差最小值: ${minVariance.variance.toExponential(4)}`);
    console.log(`  零偏稳定性: ${biasStability.toExponential(4)} m`);
    
    return {
      allanVariances,
      biasStability,
      minVarianceTau: minVariance.tau,
      samples: outputs.length
    };
  }
  
  calculateOverallScore(tests) {
    let score = 0;
    let maxScore = 0;
    
    if (tests.linearity.rSquared > 0.999) score += 20;
    else if (tests.linearity.rSquared > 0.99) score += 15;
    else if (tests.linearity.rSquared > 0.95) score += 10;
    maxScore += 20;
    
    if (tests.frequencyResponse.qualityFactor > 100) score += 15;
    else if (tests.frequencyResponse.qualityFactor > 50) score += 10;
    else if (tests.frequencyResponse.qualityFactor > 10) score += 5;
    maxScore += 15;
    
    if (tests.crossAxisSensitivity.ratio < 0.1) score += 15;
    else if (tests.crossAxisSensitivity.ratio < 1) score += 10;
    else if (tests.crossAxisSensitivity.ratio < 5) score += 5;
    maxScore += 15;
    
    if (tests.biasStability.biasStability < 1e-10) score += 15;
    else if (tests.biasStability.biasStability < 1e-9) score += 10;
    else if (tests.biasStability.biasStability < 1e-8) score += 5;
    maxScore += 15;
    
    if (tests.voltageEffect.voltageCoefficient < 10) score += 10;
    else if (tests.voltageEffect.voltageCoefficient < 50) score += 5;
    maxScore += 10;
    
    if (tests.temperatureEffect.temperatureCoefficient < 0.1) score += 10;
    else if (tests.temperatureEffect.temperatureCoefficient < 1) score += 5;
    maxScore += 10;
    
    if (tests.noiseDensity.noiseDensity < 1e-12) score += 15;
    else if (tests.noiseDensity.noiseDensity < 1e-10) score += 10;
    else if (tests.noiseDensity.noiseDensity < 1e-8) score += 5;
    maxScore += 15;
    
    return (score / maxScore) * 100;
  }
}

class GyroCalibrator {
  constructor(params = {}) {
    this.tester = new GyroPerformanceTester(params);
    this.calibrationData = null;
  }
  
  calibrate() {
    console.log('\n' + '='.repeat(60));
    console.log('MEMS陀螺仪自动校准');
    console.log('='.repeat(60));
    
    const calibration = {
      timestamp: new Date().toISOString(),
      steps: []
    };
    
    console.log('\n步骤1: 零偏校准');
    calibration.steps.push(this.calibrateBias());
    
    console.log('\n步骤2: 灵敏度校准');
    calibration.steps.push(this.calibrateSensitivity());
    
    console.log('\n步骤3: 正交误差补偿校准');
    calibration.steps.push(this.calibrateQuadrature());
    
    console.log('\n步骤4: 温度补偿校准');
    calibration.steps.push(this.calibrateTemperature());
    
    console.log('\n步骤5: 综合验证');
    calibration.verification = this.verifyCalibration(calibration.steps);
    
    this.calibrationData = calibration;
    
    console.log('\n校准完成!');
    console.log(`校准系数: ${JSON.stringify(calibration.verification.calibrationCoefficients, null, 2)}`);
    
    return calibration;
  }
  
  calibrateBias() {
    console.log('  测量零输入输出...');
    
    const gyro = this.tester.createGyroscope();
    gyro.setParameters({ angularVel: 0, kxy: 0, kyx: 0 });
    gyro.reset();
    this.tester.runSimulation(gyro, 0.05);
    
    const state = gyro.getState();
    const bias = state.senseAmplitude;
    
    console.log(`  零偏值: ${bias.toExponential(6)} m`);
    console.log(`  补偿值: ${-bias.toExponential(6)} m`);
    
    return {
      name: 'bias',
      bias,
      compensation: -bias,
      status: bias < 1e-8 ? 'pass' : 'warn'
    };
  }
  
  calibrateSensitivity() {
    console.log('  测量输入输出特性...');
    
    const gyro = this.tester.createGyroscope();
    const deg2rad = Math.PI / 180;
    
    const testPoints = [0, 50, 100, 150, 200];
    const outputs = [];
    
    for (const deg of testPoints) {
      const omega = deg * deg2rad;
      gyro.setParameters({ angularVel: omega });
      gyro.reset();
      this.tester.runSimulation(gyro, 0.03);
      
      const state = gyro.getState();
      outputs.push({ input: omega, output: state.senseAmplitude });
    }
    
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
    for (const p of outputs) {
      sumX += p.input;
      sumY += p.output;
      sumXY += p.input * p.output;
      sumX2 += p.input * p.input;
    }
    const n = outputs.length;
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    
    const targetSensitivity = 1e-7;
    const gainCorrection = targetSensitivity / slope;
    
    console.log(`  实际灵敏度: ${slope.toExponential(4)} m/(rad/s)`);
    console.log(`  目标灵敏度: ${targetSensitivity.toExponential(4)} m/(rad/s)`);
    console.log(`  增益修正系数: ${gainCorrection.toFixed(4)}`);
    
    return {
      name: 'sensitivity',
      actualSensitivity: slope,
      targetSensitivity,
      gainCorrection,
      intercept,
      status: Math.abs(gainCorrection - 1) < 0.1 ? 'pass' : 'warn'
    };
  }
  
  calibrateQuadrature() {
    console.log('  测量正交误差并计算补偿...');
    
    const testCouplings = [0.01, 0.05, 0.1];
    const results = [];
    
    for (const coupling of testCouplings) {
      const gyro = this.tester.createGyroscope({ kxy: coupling, kyx: coupling });
      gyro.setParameters({ angularVel: 0 });
      gyro.reset();
      this.tester.runSimulation(gyro, 0.03);
      
      const state = gyro.getState();
      
      const requiredCompensation = state.quadratureError / state.driveAmplitude;
      
      results.push({
        coupling,
        quadratureError: state.quadratureError,
        requiredCompensation
      });
      
      console.log(`  耦合${(coupling * 100).toFixed(1)}%: 误差=${state.quadratureError.toExponential(4)}m, 补偿=${(requiredCompensation * 100).toFixed(2)}%`);
    }
    
    const avgCompensation = results.reduce((sum, r) => sum + r.requiredCompensation, 0) / results.length;
    
    return {
      name: 'quadrature',
      testResults: results,
      recommendedCompensationGain: avgCompensation,
      status: avgCompensation < 0.5 ? 'pass' : 'warn'
    };
  }
  
  calibrateTemperature() {
    console.log('  测量温度特性...');
    
    const temperatures = [250, 300, 350, 400];
    const outputs = [];
    
    for (const temp of temperatures) {
      const gyro = this.tester.createGyroscope({ temperature: temp });
      gyro.setParameters({ angularVel: 1 });
      gyro.reset();
      this.tester.runSimulation(gyro, 0.02);
      
      const state = gyro.getState();
      outputs.push({ temperature: temp, output: state.senseAmplitude });
      console.log(`  ${temp}K: 输出=${state.senseAmplitude.toExponential(4)}m`);
    }
    
    const sumT = outputs.reduce((s, o) => s + o.temperature, 0);
    const sumO = outputs.reduce((s, o) => s + o.output, 0);
    const sumTO = outputs.reduce((s, o) => s + o.temperature * o.output, 0);
    const sumT2 = outputs.reduce((s, o) => s + o.temperature * o.temperature, 0);
    const n = outputs.length;
    
    const tempCoeff = (n * sumTO - sumT * sumO) / (n * sumT2 - sumT * sumT);
    const tempIntercept = (sumO - tempCoeff * sumT) / n;
    
    return {
      name: 'temperature',
      temperatureCoefficient: tempCoeff,
      temperatureIntercept: tempIntercept,
      compensationModel: `output = output_measured - ${tempCoeff.toExponential(4)} * (T - 300)`,
      status: Math.abs(tempCoeff) < 1e-10 ? 'pass' : 'warn'
    };
  }
  
  verifyCalibration(steps) {
    console.log('\n  执行校准后验证...');
    
    const biasStep = steps.find(s => s.name === 'bias');
    const sensitivityStep = steps.find(s => s.name === 'sensitivity');
    
    const calibratedGyro = this.tester.createGyroscope({
      compensationGain: sensitivityStep.gainCorrection
    });
    calibratedGyro.setParameters({ angularVel: 100 * Math.PI / 180 });
    calibratedGyro.reset();
    this.tester.runSimulation(calibratedGyro, 0.03);
    
    const state = calibratedGyro.getState();
    
    const calibratedOutput = (state.senseAmplitude - biasStep.compensation) * sensitivityStep.gainCorrection;
    
    const expectedOutput = sensitivityStep.targetSensitivity * 100 * Math.PI / 180;
    const error = Math.abs(calibratedOutput - expectedOutput) / expectedOutput * 100;
    
    console.log(`  校准后输出: ${calibratedOutput.toExponential(4)}m`);
    console.log(`  期望输出: ${expectedOutput.toExponential(4)}m`);
    console.log(`  误差: ${error.toFixed(2)}%`);
    
    return {
      calibratedOutput,
      expectedOutput,
      error,
      calibrationCoefficients: {
        biasCompensation: biasStep.compensation,
        gainCorrection: sensitivityStep.gainCorrection
      },
      status: error < 5 ? 'pass' : 'fail'
    };
  }
  
  getCalibrationReport() {
    if (!this.calibrationData) {
      return { error: '尚未执行校准' };
    }
    
    return {
      ...this.calibrationData,
      summary: {
        totalSteps: this.calibrationData.steps.length,
        passedSteps: this.calibrationData.steps.filter(s => s.status === 'pass').length,
        overallStatus: this.calibrationData.verification.status
      }
    };
  }
}

module.exports = { GyroPerformanceTester, GyroCalibrator };

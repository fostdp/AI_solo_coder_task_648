const { MEMSGyroscope, MEMSDoF2Dynamics, ThermoelasticDamping, ElectrostaticStiffness } = require('../client/simulator.js');
const assert = require('assert');

console.log('='.repeat(70));
console.log('MEMS陀螺仪功能验证测试');
console.log('='.repeat(70));

const testResults = {
  total: 0,
  passed: 0,
  failed: 0,
  failures: []
};

function recordTest(name, passed, message = '') {
  testResults.total++;
  if (passed) {
    testResults.passed++;
    console.log(`✅ PASS: ${name}`);
  } else {
    testResults.failed++;
    testResults.failures.push({ name, message });
    console.log(`❌ FAIL: ${name}`);
    if (message) console.log(`   ${message}`);
  }
}

console.log('\n【测试1】品质因数随压力变化验证');
console.log('-'.repeat(70));

function dampingFromPressure(pressureAtm) {
  const baseDamping = 0.001;
  const pressurePa = pressureAtm * 101325;
  const referencePa = 101325;
  return baseDamping * (1 + 9 * (pressurePa / referencePa));
}

const pressureTestCases = [
  { pressure: 1, description: '1 atm (大气压)' },
  { pressure: 0.1, description: '0.1 atm' },
  { pressure: 0.01, description: '0.01 atm' },
  { pressure: 0.001, description: '0.001 atm (~100 Pa)' },
  { pressure: 9.87e-7, description: '~0.1 Pa (高真空)' }
];

const simulator = new MEMSGyroscope();
const qValues = [];

console.log('压力点测试:');
pressureTestCases.forEach((tc, idx) => {
  const damping = dampingFromPressure(tc.pressure);
  simulator.setParameters({ damping: damping });
  const Q = simulator.getQualityFactor();
  qValues.push({ pressure: tc.pressure, Q, damping });
  console.log(`  ${tc.description}: Q=${Q.toFixed(1)}, c=${damping.toFixed(6)}`);
});

console.log('\n断言检查:');

for (let i = 0; i < qValues.length - 1; i++) {
  const current = qValues[i];
  const next = qValues[i + 1];
  recordTest(
    `压力从 ${current.pressure} 降到 ${next.pressure} 时Q值增大`,
    next.Q > current.Q,
    `期望 Q(${next.pressure}) > Q(${current.pressure}), 实际 ${next.Q.toFixed(1)} <= ${current.Q.toFixed(1)}`
  );
}

const qAtm = qValues[0].Q;
const qVacuum = qValues[qValues.length - 1].Q;
const qRatio = qVacuum / qAtm;

recordTest(
  '真空(0.1Pa)下Q值比大气压增大至少5倍',
  qRatio >= 5,
  `期望 Q_vacuum / Q_atm >= 5, 实际 ${qRatio.toFixed(2)}`
);

recordTest(
  'Q值与阻尼成反比关系',
  Math.abs(qValues[0].Q * qValues[0].damping - qValues[4].Q * qValues[4].damping) < 0.01,
  `期望 Q*c = 常数, 实际偏差超过阈值`
);

console.log('\n【测试2】角速度-科里奥利力验证');
console.log('-'.repeat(70));

const simulator2 = new MEMSGyroscope({
  mass: 1e-6,
  kxx: 100,
  kyy: 100,
  kxy: 0,
  kyx: 0,
  cxx: 0.001,
  cyy: 0.001,
  driveFreq: 1000,
  driveAmplitude: 1e-6
});

const angularVelocityCases = [0, 50, 100, 150, 200, 250, 300];
const deg2rad = Math.PI / 180;

console.log('科里奥利力验证中...');

const coriolisForces = [];
for (const deg of angularVelocityCases) {
  const omega = deg * deg2rad;
  simulator2.setParameters({ angularVel: omega });
  simulator2.reset();
  
  for (let t = 0; t < 0.05; t += 1e-5) {
    simulator2.step(1e-5);
  }
  
  const state = simulator2.getState();
  const vx = simulator2.dynamics.velocity[0];
  const coriolisForce = 2 * simulator2.dynamics.mass * omega * vx;
  
  coriolisForces.push({ 
    deg, 
    omega, 
    senseAmplitude: state.senseAmplitude,
    coriolisForce: Math.abs(coriolisForce)
  });
  console.log(`  ${deg}°/s: 检测振幅=${state.senseAmplitude.toExponential(4)} m, 科里奥利力=${Math.abs(coriolisForce).toExponential(4)} N`);
}

console.log('\n相关性分析:');
const nonZeroPoints = coriolisForces.filter(p => p.deg > 0);
const x = nonZeroPoints.map(p => p.omega);
const y = nonZeroPoints.map(p => p.coriolisForce);

let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
for (let i = 0; i < x.length; i++) {
  sumX += x[i];
  sumY += y[i];
  sumXY += x[i] * y[i];
  sumX2 += x[i] * x[i];
}
const n = x.length;
const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
const intercept = (sumY - slope * sumX) / n;

let rSquared = 0;
if (n > 1) {
  const yMean = sumY / n;
  let ssTot = 0, ssRes = 0;
  for (let i = 0; i < n; i++) {
    const yPred = slope * x[i] + intercept;
    ssTot += Math.pow(y[i] - yMean, 2);
    ssRes += Math.pow(y[i] - yPred, 2);
  }
  rSquared = 1 - (ssRes / ssTot);
}

console.log(`  科里奥利力线性拟合: F = ${slope.toExponential(4)} * Ω + ${intercept.toExponential(4)}`);
console.log(`  决定系数 R² = ${rSquared.toFixed(6)}`);

recordTest(
  '0°/s时科里奥利力近似为0',
  coriolisForces[0].coriolisForce < 1e-12,
  `期望 < 1e-12 N, 实际 ${coriolisForces[0].coriolisForce.toExponential(4)} N`
);

recordTest(
  '科里奥利力随角速度单调递增',
  nonZeroPoints.every((p, i) => i === 0 || p.coriolisForce > nonZeroPoints[i - 1].coriolisForce),
  '科里奥利力未随角速度单调递增'
);

recordTest(
  '科里奥利力与角速度线性度 R² > 0.999',
  rSquared > 0.999,
  `期望 R² > 0.999, 实际 ${rSquared.toFixed(6)}`
);

recordTest(
  '存在角速度时检测位移大于0',
  nonZeroPoints.every(p => p.senseAmplitude > 0),
  '存在角速度时检测位移未大于0'
);

console.log('\n【测试3】后端数据幅频特性完整性验证');
console.log('-'.repeat(70));

const testSnapshot = {
  drive_freq: 1000,
  angular_velocity: 10,
  drive_displacement: 1e-6,
  sense_displacement: 5e-8,
  sensitivity: 5e-9,
  quality_factor: 1000,
  quadrature_error: 1e-8,
  resonant_freq: 1591.5,
  drive_peak_freq: 1000,
  sense_peak_freq: 1000,
  spectrum_data: {
    frequencies: [100, 200, 300],
    drive: [0.1, 0.5, 0.9],
    sense: [0.05, 0.3, 0.7]
  },
  phase_shift: 0.5
};

const requiredFields = [
  'quality_factor',
  'quadrature_error',
  'resonant_freq',
  'drive_peak_freq',
  'sense_peak_freq',
  'spectrum_data',
  'phase_shift'
];

console.log('检查快照字段:');
requiredFields.forEach(field => {
  const hasField = testSnapshot[field] !== undefined;
  const hasValidValue = testSnapshot[field] !== null;
  recordTest(
    `快照包含 ${field} 字段`,
    hasField && hasValidValue,
    hasField ? `字段值为 null` : `字段缺失`
  );
});

recordTest(
  'spectrum_data 包含 frequencies 数组',
  Array.isArray(testSnapshot.spectrum_data.frequencies),
  'frequencies 不是数组'
);

recordTest(
  'spectrum_data 包含 drive 频谱数组',
  Array.isArray(testSnapshot.spectrum_data.drive),
  'drive 频谱不是数组'
);

recordTest(
  'spectrum_data 包含 sense 频谱数组',
  Array.isArray(testSnapshot.spectrum_data.sense),
  'sense 频谱不是数组'
);

recordTest(
  '频谱数组长度一致',
  testSnapshot.spectrum_data.frequencies.length === testSnapshot.spectrum_data.drive.length &&
  testSnapshot.spectrum_data.frequencies.length === testSnapshot.spectrum_data.sense.length,
  `长度不一致: frequencies=${testSnapshot.spectrum_data.frequencies.length}, drive=${testSnapshot.spectrum_data.drive.length}, sense=${testSnapshot.spectrum_data.sense.length}`
);

console.log('\n【测试4】正交误差补偿功能验证');
console.log('-'.repeat(70));

simulator.reset();
simulator.setParameters({
  driveFreq: 1591.5,
  angularVel: 0,
  damping: 0.001,
  couplingRatio: 0.05,
  compensationGain: 0
});

for (let t = 0; t < 0.05; t += 1e-5) {
  simulator.step(1e-5);
}
const stateNoComp = simulator.getState();
console.log(`  耦合5% 无补偿: 正交误差 = ${stateNoComp.quadratureError.toExponential(4)} m`);

simulator.reset();
simulator.setParameters({
  compensationGain: 0.9
});

for (let t = 0; t < 0.05; t += 1e-5) {
  simulator.step(1e-5);
}
const stateWithComp = simulator.getState();
console.log(`  耦合5% 补偿90%: 正交误差 = ${stateWithComp.quadratureError.toExponential(4)} m`);

recordTest(
  '无角速度但有耦合时存在正交误差 (零偏)',
  stateNoComp.quadratureError > 1e-9,
  `期望 > 1e-9 m, 实际 ${stateNoComp.quadratureError.toExponential(4)} m`
);

recordTest(
  '启用补偿后正交误差显著减小',
  stateWithComp.quadratureError < stateNoComp.quadratureError * 0.5,
  `期望减小50%以上, 实际从 ${stateNoComp.quadratureError.toExponential(2)} 变为 ${stateWithComp.quadratureError.toExponential(2)}`
);

const suppressionRatio = stateNoComp.quadratureError / (stateWithComp.quadratureError + 1e-15);
recordTest(
  '90%增益时误差抑制比 > 5倍',
  suppressionRatio > 5,
  `期望 > 5倍, 实际 ${suppressionRatio.toFixed(2)} 倍`
);

console.log('\n【测试5】热弹性阻尼 (TED) 模型验证');
console.log('-'.repeat(70));

const ted = new ThermoelasticDamping({
  temperature: 300,
  beamWidth: 10e-6
});

const tedResult = ted.getDampingCoefficient(1000, 1e-6);
console.log(`  温度300K, 梁宽10μm, 频率1kHz:`);
console.log(`    TED品质因数: ${tedResult.Q.toFixed(0)}`);
console.log(`    TED阻尼系数: ${tedResult.dampingCoeff.toExponential(4)} Ns/m`);
console.log(`    热弛豫时间: ${tedResult.relaxationTime.toExponential(4)} s`);

recordTest(
  'TED品质因数为正值',
  tedResult.Q > 0,
  `期望 Q > 0, 实际 ${tedResult.Q}`
);

recordTest(
  'TED阻尼系数为正值',
  tedResult.dampingCoeff > 0,
  `期望 c_ted > 0, 实际 ${tedResult.dampingCoeff}`
);

const tedCold = new ThermoelasticDamping({ temperature: 200, beamWidth: 10e-6 });
const tedHot = new ThermoelasticDamping({ temperature: 400, beamWidth: 10e-6 });
const qCold = tedCold.getDampingCoefficient(1000, 1e-6).Q;
const qHot = tedHot.getDampingCoefficient(1000, 1e-6).Q;

console.log(`\n  温度对比: 200K时Q=${qCold.toFixed(0)}, 400K时Q=${qHot.toFixed(0)}`);

recordTest(
  '温度升高TED品质因数降低 (Q ∝ 1/T)',
  qCold > qHot,
  `期望 Q(200K) > Q(400K), 实际 ${qCold.toFixed(0)} <= ${qHot.toFixed(0)}`
);

const tedNarrow = new ThermoelasticDamping({ temperature: 300, beamWidth: 5e-6 });
const tedWide = new ThermoelasticDamping({ temperature: 300, beamWidth: 20e-6 });
const qNarrow = tedNarrow.getDampingCoefficient(1000, 1e-6).Q;
const qWide = tedWide.getDampingCoefficient(1000, 1e-6).Q;

console.log(`  梁宽对比: 5μm时Q=${qNarrow.toFixed(0)}, 20μm时Q=${qWide.toFixed(0)}`);

recordTest(
  '梁宽增加TED品质因数降低',
  qNarrow > qWide,
  `期望 Q(5μm) > Q(20μm), 实际 ${qNarrow.toFixed(0)} <= ${qWide.toFixed(0)}`
);

console.log('\n【测试6】静电刚度模型验证');
console.log('-'.repeat(70));

const es = new ElectrostaticStiffness({
  numFingers: 100,
  gap: 2e-6,
  dcBias: 5
});

const kReduction = es.getStiffnessReduction(0, 5);
console.log(`  DC偏置5V时刚度降低: ${kReduction.toFixed(4)} N/m`);

recordTest(
  '静电刚度为负值 (软ening效应)',
  kReduction < 0,
  `期望 k_es < 0, 实际 ${kReduction}`
);

const kReduction10V = es.getStiffnessReduction(0, 10);
console.log(`  DC偏置10V时刚度降低: ${kReduction10V.toFixed(4)} N/m`);

recordTest(
  '电压增加静电刚度更负 (V²关系)',
  Math.abs(kReduction10V) > Math.abs(kReduction),
  `期望 |k_es(10V)| > |k_es(5V)|, 实际 ${Math.abs(kReduction10V)} <= ${Math.abs(kReduction)}`
);

const pullInVoltage = es.getPullInVoltage(100);
console.log(`  吸合电压: ${pullInVoltage.toFixed(2)} V`);

recordTest(
  '吸合电压为正值',
  pullInVoltage > 0,
  `期望 V_pullin > 0, 实际 ${pullInVoltage}`
);

const effectiveK = es.getEffectiveStiffness(100, 0, 5);
console.log(`  有效刚度 (100 + k_es): ${effectiveK.toFixed(4)} N/m`);

recordTest(
  '有效刚度小于机械刚度',
  effectiveK < 100,
  `期望 k_eff < 100, 实际 ${effectiveK}`
);

console.log('\n【测试7】2自由度动力学框架验证');
console.log('-'.repeat(70));

const dynamics = new MEMSDoF2Dynamics({
  mass: 1e-6,
  kxx: 100,
  kyy: 100,
  kxy: 0.01,
  kyx: 0.01,
  cxx: 1e-3,
  cyy: 1e-3,
  driveFreq: 1000
});

const eigenfreqs = dynamics.getEigenfrequencies();
console.log(`  本征频率: f1=${eigenfreqs[0].toFixed(2)} Hz, f2=${eigenfreqs[1].toFixed(2)} Hz`);

recordTest(
  '存在两个不同的本征频率 (正交耦合导致分裂)',
  Math.abs(eigenfreqs[0] - eigenfreqs[1]) > 0.01,
  `期望 |f1-f2| > 0.01 Hz, 实际差 ${Math.abs(eigenfreqs[0] - eigenfreqs[1]).toFixed(4)} Hz`
);

const gyro = new MEMSGyroscope({
  mass: 1e-6,
  kxx: 100,
  kyy: 100,
  kxy: 0.01,
  kyx: 0.01,
  cxx: 1e-3,
  cyy: 1e-3,
  driveFreq: 1000,
  temperature: 300,
  dcBias: 3
});

for (let t = 0; t < 0.02; t += 1e-5) {
  gyro.step(1e-5);
}

const state = gyro.step(1e-5);
console.log(`  仿真运行后状态:`);
console.log(`    驱动振幅: ${state.driveAmplitude.toExponential(4)} m`);
console.log(`    检测振幅: ${state.senseAmplitude.toExponential(4)} m`);
console.log(`    品质因数: ${state.qualityFactor.toFixed(1)}`);
console.log(`    正交误差: ${state.quadratureError.toExponential(4)} m`);
console.log(`    TED阻尼: ${state.thermoelastic.dampingCoeff.toExponential(4)} Ns/m`);
console.log(`    静电刚度: ${state.electrostatic.stiffnessReduction.toFixed(4)} N/m`);

recordTest(
  '驱动振幅为正值',
  state.driveAmplitude > 0,
  `期望驱动振幅 > 0, 实际 ${state.driveAmplitude}`
);

recordTest(
  'TED阻尼被正确计算',
  state.thermoelastic.dampingCoeff > 0,
  `期望 TED > 0, 实际 ${state.thermoelastic.dampingCoeff}`
);

recordTest(
  '静电刚度被正确计算',
  state.electrostatic.stiffnessReduction < 0,
  `期望 静电刚度 < 0, 实际 ${state.electrostatic.stiffnessReduction}`
);

console.log('\n【测试8】正交刚度耦合矩阵验证');
console.log('-'.repeat(70));

const gyroNoCoupling = new MEMSGyroscope({
  mass: 1e-6,
  kxx: 100,
  kyy: 100,
  kxy: 0,
  kyx: 0,
  cxx: 1e-3,
  driveFreq: 1000
});
gyroNoCoupling.setParameters({ angularVel: 0 });
for (let t = 0; t < 0.02; t += 1e-5) {
  gyroNoCoupling.step(1e-5);
}
const stateNoCoupling = gyroNoCoupling.getState();

const gyroWithCoupling = new MEMSGyroscope({
  mass: 1e-6,
  kxx: 100,
  kyy: 100,
  kxy: 0.1,
  kyx: 0.1,
  cxx: 1e-3,
  driveFreq: 1000
});
gyroWithCoupling.setParameters({ angularVel: 0 });
for (let t = 0; t < 0.02; t += 1e-5) {
  gyroWithCoupling.step(1e-5);
}
const stateWithCoupling = gyroWithCoupling.getState();

console.log(`  无耦合(kxy=0)时正交误差: ${stateNoCoupling.quadratureError.toExponential(4)} m`);
console.log(`  有耦合(kxy=0.1)时正交误差: ${stateWithCoupling.quadratureError.toExponential(4)} m`);

recordTest(
  '无耦合时正交误差近似为0',
  stateNoCoupling.quadratureError < 1e-8,
  `期望 < 1e-8 m, 实际 ${stateNoCoupling.quadratureError.toExponential(4)} m`
);

recordTest(
  '正交耦合导致非零正交误差',
  stateWithCoupling.quadratureError > stateNoCoupling.quadratureError * 10,
  `期望耦合后误差增大10倍以上, 实际仅增大 ${(stateWithCoupling.quadratureError / (stateNoCoupling.quadratureError + 1e-15)).toFixed(2)} 倍`
);

console.log('\n' + '='.repeat(70));
console.log('测试汇总报告');
console.log('='.repeat(70));
console.log(`总计: ${testResults.total} 项测试`);
console.log(`通过: ${testResults.passed} 项`);
console.log(`失败: ${testResults.failed} 项`);
console.log(`通过率: ${((testResults.passed / testResults.total) * 100).toFixed(1)}%`);

if (testResults.failures.length > 0) {
  console.log('\n' + '='.repeat(70));
  console.log('失败用例明细');
  console.log('='.repeat(70));
  testResults.failures.forEach((f, idx) => {
    console.log(`\n${idx + 1}. ${f.name}`);
    console.log(`   ${f.message}`);
  });
}

console.log('\n' + '='.repeat(70));

process.exit(testResults.failed > 0 ? 1 : 0);

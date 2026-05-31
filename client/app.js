const gyroCanvas = document.getElementById('gyroCanvas');
const gyroCtx = gyroCanvas.getContext('2d');
const spectrumCanvas = document.getElementById('spectrumCanvas');
const spectrumCtx = spectrumCanvas.getContext('2d');
const modalCanvas = document.getElementById('modalCanvas');
const modalCtx = modalCanvas.getContext('2d');

function resizeCanvas() {
  gyroCanvas.width = gyroCanvas.offsetWidth * window.devicePixelRatio;
  gyroCanvas.height = gyroCanvas.offsetHeight * window.devicePixelRatio;
  gyroCtx.scale(window.devicePixelRatio, window.devicePixelRatio);
  
  spectrumCanvas.width = spectrumCanvas.offsetWidth * window.devicePixelRatio;
  spectrumCanvas.height = spectrumCanvas.offsetHeight * window.devicePixelRatio;
  spectrumCtx.scale(window.devicePixelRatio, window.devicePixelRatio);
  
  modalCanvas.width = modalCanvas.offsetWidth * window.devicePixelRatio;
  modalCanvas.height = modalCanvas.offsetHeight * window.devicePixelRatio;
  modalCtx.scale(window.devicePixelRatio, window.devicePixelRatio);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

const simulator = new MEMSGyroscope({
  mass: 1e-6,
  kxx: 100,
  kyy: 100,
  kxy: 0.01,
  kyx: 0.01,
  cxx: 0.001,
  cyy: 0.001,
  driveFreq: 1000,
  driveAmplitude: 1e-3,
  temperature: 300,
  beamWidth: 10e-6,
  numFingers: 100,
  gap: 2e-6,
  dcBias: 0,
  compensationGain: 0,
  angularVelocity: 10
});

const controls = {
  driveFreq: document.getElementById('driveFreq'),
  angularVel: document.getElementById('angularVel'),
  damping: document.getElementById('damping'),
  stiffness: document.getElementById('stiffness'),
  mass: document.getElementById('mass'),
  temperature: document.getElementById('temperature'),
  beamWidth: document.getElementById('beamWidth'),
  dcBias: document.getElementById('dcBias'),
  numFingers: document.getElementById('numFingers'),
  couplingRatio: document.getElementById('couplingRatio'),
  compensationGain: document.getElementById('compensationGain')
};

const displays = {
  driveFreq: document.getElementById('driveFreqVal'),
  angularVel: document.getElementById('angularVelVal'),
  damping: document.getElementById('dampingVal'),
  stiffness: document.getElementById('stiffnessVal'),
  mass: document.getElementById('massVal'),
  temperature: document.getElementById('tempVal'),
  beamWidth: document.getElementById('beamWidthVal'),
  dcBias: document.getElementById('dcBiasVal'),
  numFingers: document.getElementById('numFingersVal'),
  couplingRatio: document.getElementById('couplingVal'),
  compensationGain: document.getElementById('compensationVal'),
  driveDisp: document.getElementById('driveDisp'),
  senseDisp: document.getElementById('senseDisp'),
  sensitivity: document.getElementById('sensitivity'),
  qualityFactor: document.getElementById('qualityFactor'),
  quadratureError: document.getElementById('quadratureError'),
  resonantFreq: document.getElementById('resonantFreq'),
  tedDamping: document.getElementById('tedDamping'),
  esStiffness: document.getElementById('esStiffness'),
  drivePeakFreq: document.getElementById('drivePeakFreq'),
  sensePeakFreq: document.getElementById('sensePeakFreq')
};

const params = {
  driveFreq: 1000,
  angularVel: 10,
  damping: 0.001,
  stiffness: 100,
  mass: 1e-6,
  temperature: 300,
  beamWidth: 10e-6,
  dcBias: 0,
  numFingers: 100,
  couplingRatio: 0.01,
  compensationGain: 0
};

function updateControlValues() {
  params.driveFreq = parseFloat(controls.driveFreq.value);
  params.angularVel = parseFloat(controls.angularVel.value);
  params.damping = parseFloat(controls.damping.value);
  params.stiffness = parseFloat(controls.stiffness.value);
  params.mass = parseFloat(controls.mass.value);
  params.temperature = parseFloat(controls.temperature.value);
  params.beamWidth = parseFloat(controls.beamWidth.value) * 1e-6;
  params.dcBias = parseFloat(controls.dcBias.value);
  params.numFingers = parseInt(controls.numFingers.value);
  params.couplingRatio = parseFloat(controls.couplingRatio.value);
  params.compensationGain = parseFloat(controls.compensationGain.value);
  
  displays.driveFreq.textContent = params.driveFreq;
  displays.angularVel.textContent = params.angularVel;
  displays.damping.textContent = params.damping.toFixed(5);
  displays.stiffness.textContent = params.stiffness;
  displays.mass.textContent = params.mass.toFixed(7);
  displays.temperature.textContent = params.temperature;
  displays.beamWidth.textContent = (params.beamWidth * 1e6).toFixed(1);
  displays.dcBias.textContent = params.dcBias.toFixed(1);
  displays.numFingers.textContent = params.numFingers;
  displays.couplingRatio.textContent = params.couplingRatio.toFixed(3);
  displays.compensationGain.textContent = params.compensationGain.toFixed(2);
  
  simulator.setParameters(params);
}

Object.values(controls).forEach(control => {
  control.addEventListener('input', updateControlValues);
});

updateControlValues();

let lastTime = 0;
let currentState = null;
let currentSpectrum = null;
let currentTed = null;
let currentEs = null;

function animate(currentTime) {
  const dt = Math.min((currentTime - lastTime) / 1000, 0.0005);
  lastTime = currentTime;
  
  const state = simulator.step(dt);
  currentState = state;
  currentTed = state.thermoelastic;
  currentEs = state.electrostatic;
  
  displays.driveDisp.textContent = state.driveAmplitude.toExponential(4);
  displays.senseDisp.textContent = state.senseAmplitude.toExponential(4);
  displays.sensitivity.textContent = state.sensitivity.toExponential(4);
  displays.qualityFactor.textContent = state.qualityFactor.toFixed(1);
  displays.quadratureError.textContent = state.quadratureError.toExponential(4);
  displays.resonantFreq.textContent = state.eigenfrequencies[0].toFixed(2);
  displays.tedDamping.textContent = currentTed.dampingCoeff.toExponential(4);
  displays.esStiffness.textContent = currentEs.stiffnessReduction.toFixed(2);
  
  if (Math.random() < 0.1) {
    currentSpectrum = simulator.computeSpectrum();
    if (currentSpectrum && currentSpectrum.drivePeakFreq !== undefined) {
      displays.drivePeakFreq.textContent = currentSpectrum.drivePeakFreq.toFixed(1);
      displays.sensePeakFreq.textContent = (currentSpectrum.sensePeakFreq || 0).toFixed(1);
    }
  }
  
  drawGyro();
  drawSpectrum();
  
  requestAnimationFrame(animate);
}

function drawGyro() {
  const width = gyroCanvas.offsetWidth;
  const height = gyroCanvas.offsetHeight;
  
  gyroCtx.fillStyle = '#0a0a1a';
  gyroCtx.fillRect(0, 0, width, height);
  
  const centerX = width / 2;
  const centerY = height / 2;
  
  const driveScale = 15000000;
  const senseScale = 15000000;
  
  const driveOffset = currentState ? currentState.displacement[0] * driveScale : 0;
  const senseOffset = currentState ? currentState.displacement[1] * senseScale : 0;
  
  const proofMassSize = 80;
  const combFingerWidth = 4;
  const combFingerHeight = 20;
  const combCount = 8;
  
  gyroCtx.strokeStyle = '#333';
  gyroCtx.lineWidth = 1;
  for (let i = -width; i < width * 2; i += 50) {
    gyroCtx.beginPath();
    gyroCtx.moveTo(i, 0);
    gyroCtx.lineTo(i, height);
    gyroCtx.stroke();
  }
  for (let i = -height; i < height * 2; i += 50) {
    gyroCtx.beginPath();
    gyroCtx.moveTo(0, i);
    gyroCtx.lineTo(width, i);
    gyroCtx.stroke();
  }
  
  gyroCtx.font = '14px monospace';
  gyroCtx.fillStyle = '#00d4ff';
  gyroCtx.fillText('X (驱动方向)', 20, 30);
  gyroCtx.fillStyle = '#ff6b6b';
  gyroCtx.fillText('Y (检测方向)', 20, 50);
  
  gyroCtx.fillStyle = 'rgba(0, 212, 255, 0.3)';
  gyroCtx.fillRect(centerX - proofMassSize / 2 + driveOffset, centerY - proofMassSize / 2 + senseOffset, proofMassSize, proofMassSize);
  
  gyroCtx.strokeStyle = '#00d4ff';
  gyroCtx.lineWidth = 2;
  gyroCtx.strokeRect(centerX - proofMassSize / 2 + driveOffset, centerY - proofMassSize / 2 + senseOffset, proofMassSize, proofMassSize);
  
  gyroCtx.fillStyle = '#0099cc';
  gyroCtx.beginPath();
  gyroCtx.arc(centerX + driveOffset, centerY + senseOffset, 5, 0, Math.PI * 2);
  gyroCtx.fill();
  
  for (let i = 0; i < combCount; i++) {
    const y = centerY - proofMassSize / 2 + (proofMassSize / (combCount + 1)) * (i + 1) + senseOffset;
    
    gyroCtx.fillStyle = '#444';
    gyroCtx.fillRect(centerX - proofMassSize / 2 - 60 + driveOffset, y - combFingerHeight / 2, combFingerWidth, combFingerHeight);
    
    gyroCtx.fillStyle = '#00d4ff';
    gyroCtx.fillRect(centerX - proofMassSize / 2 + driveOffset, y - combFingerHeight / 2, combFingerWidth, combFingerHeight);
    
    gyroCtx.fillStyle = '#00d4ff';
    gyroCtx.fillRect(centerX + proofMassSize / 2 - combFingerWidth + driveOffset, y - combFingerHeight / 2, combFingerWidth, combFingerHeight);
    
    gyroCtx.fillStyle = '#444';
    gyroCtx.fillRect(centerX + proofMassSize / 2 + 56 + driveOffset, y - combFingerHeight / 2, combFingerWidth, combFingerHeight);
  }
  
  for (let i = 0; i < combCount; i++) {
    const x = centerX - proofMassSize / 2 + (proofMassSize / (combCount + 1)) * (i + 1) + driveOffset;
    
    gyroCtx.fillStyle = '#444';
    gyroCtx.fillRect(x - combFingerWidth / 2, centerY - proofMassSize / 2 - 60 + senseOffset, combFingerWidth, combFingerHeight);
    
    gyroCtx.fillStyle = '#ff6b6b';
    gyroCtx.fillRect(x - combFingerWidth / 2, centerY - proofMassSize / 2 + senseOffset, combFingerWidth, combFingerHeight);
    
    gyroCtx.fillStyle = '#ff6b6b';
    gyroCtx.fillRect(x - combFingerWidth / 2, centerY + proofMassSize / 2 - combFingerHeight + senseOffset, combFingerWidth, combFingerHeight);
    
    gyroCtx.fillStyle = '#444';
    gyroCtx.fillRect(x - combFingerWidth / 2, centerY + proofMassSize / 2 + 56 + senseOffset, combFingerWidth, combFingerHeight);
  }
  
  gyroCtx.strokeStyle = '#00d4ff';
  gyroCtx.lineWidth = 2;
  gyroCtx.setLineDash([5, 5]);
  gyroCtx.beginPath();
  gyroCtx.moveTo(centerX, centerY);
  gyroCtx.lineTo(centerX + driveOffset * 3, centerY);
  gyroCtx.stroke();
  gyroCtx.setLineDash([]);
  
  gyroCtx.fillStyle = '#00d4ff';
  gyroCtx.beginPath();
  gyroCtx.moveTo(centerX + driveOffset * 3, centerY);
  gyroCtx.lineTo(centerX + driveOffset * 3 - 10, centerY - 5);
  gyroCtx.lineTo(centerX + driveOffset * 3 - 10, centerY + 5);
  gyroCtx.fill();
  
  gyroCtx.strokeStyle = '#ff6b6b';
  gyroCtx.lineWidth = 2;
  gyroCtx.setLineDash([5, 5]);
  gyroCtx.beginPath();
  gyroCtx.moveTo(centerX, centerY);
  gyroCtx.lineTo(centerX, centerY + senseOffset * 3);
  gyroCtx.stroke();
  gyroCtx.setLineDash([]);
  
  gyroCtx.fillStyle = '#ff6b6b';
  gyroCtx.beginPath();
  gyroCtx.moveTo(centerX, centerY + senseOffset * 3);
  gyroCtx.lineTo(centerX - 5, centerY + senseOffset * 3 - 10);
  gyroCtx.lineTo(centerX + 5, centerY + senseOffset * 3 - 10);
  gyroCtx.fill();
  
  if (Math.abs(params.angularVel) > 0.1) {
    gyroCtx.strokeStyle = '#ffcc00';
    gyroCtx.lineWidth = 3;
    gyroCtx.beginPath();
    gyroCtx.arc(centerX, centerY, 120, 0, Math.PI * 1.5);
    gyroCtx.stroke();
    
    gyroCtx.fillStyle = '#ffcc00';
    gyroCtx.beginPath();
    gyroCtx.moveTo(centerX, centerY - 120);
    gyroCtx.lineTo(centerX - 8, centerY - 110);
    gyroCtx.lineTo(centerX + 8, centerY - 110);
    gyroCtx.fill();
    
    gyroCtx.font = 'bold 16px monospace';
    gyroCtx.fillStyle = '#ffcc00';
    gyroCtx.fillText(`Ω = ${params.angularVel} rad/s`, centerX + 130, centerY - 100);
  }
  
  if (params.couplingRatio > 0 || params.compensationGain > 0) {
    const couplingInfo = `耦合: ${(params.couplingRatio * 100).toFixed(1)}% | 补偿: ${(params.compensationGain * 100).toFixed(0)}%`;
    gyroCtx.font = '12px monospace';
    gyroCtx.fillStyle = params.compensationGain > 0 ? '#00ff88' : '#ff9900';
    gyroCtx.fillText(couplingInfo, centerX - 80, centerY + proofMassSize / 2 + 80);
  }
  
  if (currentTed && currentEs) {
    const tedInfo = `TED: ${currentTed.Q.toFixed(0)} | Δk_es: ${currentEs.stiffnessReduction.toFixed(2)} N/m`;
    gyroCtx.font = '11px monospace';
    gyroCtx.fillStyle = '#ff6bff';
    gyroCtx.fillText(tedInfo, 20, 70);
  }
  
  const chartX = width - 220;
  const chartY = 20;
  const chartW = 200;
  const chartH = 140;
  
  gyroCtx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  gyroCtx.fillRect(chartX, chartY, chartW, chartH);
  gyroCtx.strokeStyle = '#333';
  gyroCtx.strokeRect(chartX, chartY, chartW, chartH);
  
  gyroCtx.font = '11px monospace';
  gyroCtx.fillStyle = '#00d4ff';
  gyroCtx.fillText('驱动/检测振幅', chartX + 5, chartY + 14);
  gyroCtx.fillStyle = '#00ff88';
  gyroCtx.fillText('TED/静电效应', chartX + 5, chartY + 28);
  
  if (currentState) {
    gyroCtx.fillStyle = '#888';
    gyroCtx.fillText(`驱动: ${currentState.driveAmplitude.toExponential(2)} m`, chartX + 5, chartY + 48);
    gyroCtx.fillText(`检测: ${currentState.senseAmplitude.toExponential(2)} m`, chartX + 5, chartY + 62);
    gyroCtx.fillText(`Q值: ${currentState.qualityFactor.toFixed(0)}`, chartX + 5, chartY + 76);
    gyroCtx.fillText(`灵敏度: ${currentState.sensitivity.toExponential(2)}`, chartX + 5, chartY + 90);
    if (currentTed) {
      gyroCtx.fillStyle = '#ff6bff';
      gyroCtx.fillText(`TED Q: ${currentTed.Q.toFixed(0)}`, chartX + 5, chartY + 104);
    }
    if (currentEs) {
      gyroCtx.fillStyle = '#00ccff';
      gyroCtx.fillText(`Δk_es: ${currentEs.stiffnessReduction.toFixed(1)}`, chartX + 5, chartY + 118);
    }
    gyroCtx.fillStyle = '#ff9900';
    gyroCtx.fillText(`正交: ${currentState.quadratureError.toExponential(2)}`, chartX + 5, chartY + 132);
  }
  
  gyroCtx.font = '12px monospace';
  gyroCtx.fillStyle = '#00ff88';
  gyroCtx.fillText('驱动模态 (X方向): 静电梳齿驱动质量块振动', 20, height - 55);
  gyroCtx.fillText('检测模态 (Y方向): 科里奥利力引起正交振动', 20, height - 40);
  gyroCtx.fillText('框架: 2自由度微机械动力学 | TED + 静电刚度 + 耦合补偿', 20, height - 25);
}

function drawSpectrum() {
  const width = spectrumCanvas.offsetWidth;
  const height = spectrumCanvas.offsetHeight;
  
  spectrumCtx.fillStyle = '#0a0a1a';
  spectrumCtx.fillRect(0, 0, width, height);
  
  spectrumCtx.strokeStyle = '#1a1a2e';
  spectrumCtx.lineWidth = 1;
  for (let i = 0; i <= 20; i++) {
    const x = (width / 20) * i;
    spectrumCtx.beginPath();
    spectrumCtx.moveTo(x, 0);
    spectrumCtx.lineTo(x, height);
    spectrumCtx.stroke();
  }
  for (let i = 0; i <= 8; i++) {
    const y = (height / 8) * i;
    spectrumCtx.strokeStyle = i === 4 ? '#333' : '#1a1a2e';
    spectrumCtx.beginPath();
    spectrumCtx.moveTo(0, y);
    spectrumCtx.lineTo(width, y);
    spectrumCtx.stroke();
  }
  
  if (!currentSpectrum || currentSpectrum.frequencies.length === 0) {
    spectrumCtx.font = '14px monospace';
    spectrumCtx.fillStyle = '#666';
    spectrumCtx.fillText('等待数据采集...', width / 2 - 60, height / 2);
    return;
  }
  
  const { frequencies, drive, sense, drivePeakFreq, sensePeakFreq } = currentSpectrum;
  
  const maxFreq = Math.max(params.driveFreq * 2.5, 5000);
  const maxDriveAmp = Math.max(...drive, 1e-9);
  const maxSenseAmp = Math.max(...sense, 1e-9);
  
  const driveGradient = spectrumCtx.createLinearGradient(0, 0, 0, height);
  driveGradient.addColorStop(0, 'rgba(0, 212, 255, 0.8)');
  driveGradient.addColorStop(1, 'rgba(0, 212, 255, 0.1)');
  
  spectrumCtx.fillStyle = driveGradient;
  spectrumCtx.beginPath();
  spectrumCtx.moveTo(0, height);
  for (let i = 0; i < frequencies.length; i++) {
    const x = (frequencies[i] / maxFreq) * width;
    const y = height - (drive[i] / maxDriveAmp) * height * 0.85;
    spectrumCtx.lineTo(x, y);
  }
  spectrumCtx.lineTo(width, height);
  spectrumCtx.closePath();
  spectrumCtx.fill();
  
  const senseGradient = spectrumCtx.createLinearGradient(0, 0, 0, height);
  senseGradient.addColorStop(0, 'rgba(255, 107, 107, 0.6)');
  senseGradient.addColorStop(1, 'rgba(255, 107, 107, 0.05)');
  
  spectrumCtx.fillStyle = senseGradient;
  spectrumCtx.beginPath();
  spectrumCtx.moveTo(0, height);
  for (let i = 0; i < frequencies.length; i++) {
    const x = (frequencies[i] / maxFreq) * width;
    const y = height - (sense[i] / maxSenseAmp) * height * 0.85;
    spectrumCtx.lineTo(x, y);
  }
  spectrumCtx.lineTo(width, height);
  spectrumCtx.closePath();
  spectrumCtx.fill();
  
  spectrumCtx.strokeStyle = '#00d4ff';
  spectrumCtx.lineWidth = 2;
  spectrumCtx.beginPath();
  for (let i = 0; i < frequencies.length; i++) {
    const x = (frequencies[i] / maxFreq) * width;
    const y = height - (drive[i] / maxDriveAmp) * height * 0.85;
    if (i === 0) spectrumCtx.moveTo(x, y);
    else spectrumCtx.lineTo(x, y);
  }
  spectrumCtx.stroke();
  
  spectrumCtx.strokeStyle = '#ff6b6b';
  spectrumCtx.lineWidth = 2;
  spectrumCtx.beginPath();
  for (let i = 0; i < frequencies.length; i++) {
    const x = (frequencies[i] / maxFreq) * width;
    const y = height - (sense[i] / maxSenseAmp) * height * 0.85;
    if (i === 0) spectrumCtx.moveTo(x, y);
    else spectrumCtx.lineTo(x, y);
  }
  spectrumCtx.stroke();
  
  if (drivePeakFreq > 0) {
    const peakX = (drivePeakFreq / maxFreq) * width;
    
    spectrumCtx.strokeStyle = 'rgba(0, 212, 255, 0.5)';
    spectrumCtx.setLineDash([4, 2]);
    spectrumCtx.beginPath();
    spectrumCtx.moveTo(peakX, 0);
    spectrumCtx.lineTo(peakX, height);
    spectrumCtx.stroke();
    spectrumCtx.setLineDash([]);
    
    spectrumCtx.fillStyle = '#00d4ff';
    spectrumCtx.font = 'bold 11px monospace';
    spectrumCtx.fillRect(peakX + 5, 8, 85, 18);
    spectrumCtx.fillStyle = '#0a0a1a';
    spectrumCtx.fillText(`▲ ${drivePeakFreq.toFixed(0)}Hz`, peakX + 10, 22);
  }
  
  if (sensePeakFreq > 0 && Math.abs(sensePeakFreq - drivePeakFreq) > 30) {
    const peakX = (sensePeakFreq / maxFreq) * width;
    
    spectrumCtx.strokeStyle = 'rgba(255, 107, 107, 0.5)';
    spectrumCtx.setLineDash([4, 2]);
    spectrumCtx.beginPath();
    spectrumCtx.moveTo(peakX, 0);
    spectrumCtx.lineTo(peakX, height);
    spectrumCtx.stroke();
    spectrumCtx.setLineDash([]);
    
    spectrumCtx.fillStyle = '#ff6b6b';
    spectrumCtx.font = 'bold 11px monospace';
    spectrumCtx.fillRect(peakX + 5, 28, 85, 18);
    spectrumCtx.fillStyle = '#0a0a1a';
    spectrumCtx.fillText(`▲ ${sensePeakFreq.toFixed(0)}Hz`, peakX + 10, 42);
  }
  
  spectrumCtx.fillStyle = '#0a0a1a';
  spectrumCtx.fillRect(8, 8, 110, 50);
  spectrumCtx.strokeStyle = '#333';
  spectrumCtx.lineWidth = 1;
  spectrumCtx.strokeRect(8, 8, 110, 50);
  
  spectrumCtx.font = '12px monospace';
  spectrumCtx.fillStyle = '#00d4ff';
  spectrumCtx.fillText('━ 驱动模态', 15, 28);
  spectrumCtx.fillStyle = '#ff6b6b';
  spectrumCtx.fillText('━ 检测模态', 15, 48);
  
  const snr = maxDriveAmp / (maxSenseAmp + 1e-15);
  spectrumCtx.fillStyle = '#ffcc00';
  spectrumCtx.font = '11px monospace';
  spectrumCtx.fillText(`SNR: ${(20 * Math.log10(snr)).toFixed(1)} dB`, width - 90, 20);
  
  spectrumCtx.fillStyle = '#888';
  spectrumCtx.font = '10px monospace';
  spectrumCtx.fillText('0 Hz', 8, height - 5);
  spectrumCtx.fillText(`${(maxFreq / 1000).toFixed(1)} kHz`, width - 60, height - 5);
  
  spectrumCtx.fillStyle = '#00ff88';
  spectrumCtx.font = '10px monospace';
  spectrumCtx.fillText(`采样率: 10 kSPS`, width - 95, height - 22);
  spectrumCtx.fillText(`FFT点数: ${frequencies.length * 2}`, width - 95, height - 8);
}

document.getElementById('saveParams').addEventListener('click', async () => {
  const data = {
    drive_freq: params.driveFreq,
    angular_velocity: params.angularVel,
    damping: params.damping,
    stiffness: params.stiffness,
    mass: params.mass,
    coupling_ratio: params.couplingRatio,
    compensation_gain: params.compensationGain,
    temperature: params.temperature,
    beam_width: params.beamWidth * 1e6,
    dc_bias: params.dcBias,
    num_fingers: params.numFingers,
    kxy: params.couplingRatio * params.stiffness
  };
  
  try {
    const response = await fetch('/api/parameters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await response.json();
    alert(result.message);
    loadHistory();
  } catch (error) {
    alert('保存参数失败: ' + error.message);
  }
});

document.getElementById('saveSnapshot').addEventListener('click', async () => {
  const spectrum = simulator.computeSpectrum();
  const pullInVoltage = simulator.electrostatics.getPullInVoltage(params.stiffness);
  const snapshot = {
    drive_freq: params.driveFreq,
    angular_velocity: params.angularVel,
    drive_displacement: currentState.driveAmplitude,
    sense_displacement: currentState.senseAmplitude,
    sensitivity: currentState.sensitivity,
    quality_factor: currentState.qualityFactor,
    quadrature_error: currentState.quadratureError,
    resonant_freq: currentState.eigenfrequencies[0],
    drive_peak_freq: spectrum.drivePeakFreq,
    sense_peak_freq: spectrum.sensePeakFreq,
    spectrum_data: spectrum,
    phase_shift: 0,
    ted_damping: currentTed ? currentTed.dampingCoeff : 0,
    es_stiffness: currentEs ? currentEs.stiffnessReduction : 0,
    temperature: params.temperature,
    dc_bias: params.dcBias,
    eigenfreq1: currentState.eigenfrequencies[0],
    eigenfreq2: currentState.eigenfrequencies[1],
    pull_in_voltage: pullInVoltage
  };
  
  try {
    const response = await fetch('/api/snapshots', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(snapshot)
    });
    const result = await response.json();
    alert(result.message);
    loadHistory();
  } catch (error) {
    alert('保存快照失败: ' + error.message);
  }
});

async function loadHistory() {
  try {
    const paramsRes = await fetch('/api/parameters/history?limit=20');
    const paramsData = await paramsRes.json();
    const paramsHistory = document.getElementById('paramsHistory');
    paramsHistory.innerHTML = paramsData.map(p => `
      <div class="history-item">
        ${new Date(p.created_at).toLocaleString()}<br>
        驱动: ${p.drive_freq}Hz | 角速度: ${p.angular_velocity}rad/s<br>
        Q: ${(Math.sqrt(p.stiffness / p.mass) * p.mass / p.damping).toFixed(0)} | T: ${p.temperature || '-'}K
      </div>
    `).join('');
    
    const snapRes = await fetch('/api/snapshots/history?limit=20');
    const snapData = await snapRes.json();
    const snapHistory = document.getElementById('snapshotsHistory');
    snapHistory.innerHTML = snapData.map(s => `
      <div class="history-item">
        ${new Date(s.timestamp).toLocaleString()}<br>
        检测位移: ${s.sense_displacement.toExponential(2)}m | 灵敏度: ${s.sensitivity.toExponential(2)}<br>
        Q: ${s.quality_factor?.toFixed(0) || '-'} | 正交: ${s.quadrature_error?.toExponential(2) || '-'}<br>
        TED: ${s.ted_damping?.toExponential(2) || '-'} | Δk_es: ${s.es_stiffness?.toFixed(2) || '-'} N/m<br>
        模态: ${s.eigenfreq1?.toFixed(0) || '-'}/${s.eigenfreq2?.toFixed(0) || '-'} Hz
      </div>
    `).join('');
  } catch (error) {
    console.error('加载历史失败:', error);
  }
}

document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(tab.dataset.tab + 'Tab').classList.add('active');
  });
});

function drawModalAnalysis() {
  const width = modalCanvas.offsetWidth;
  const height = modalCanvas.offsetHeight;
  
  modalCtx.fillStyle = '#0a0a1a';
  modalCtx.fillRect(0, 0, width, height);
  
  if (!currentState || !currentState.eigenfrequencies) return;
  
  const eigenfreqs = currentState.eigenfrequencies;
  const centerX = width / 2;
  const centerY = height / 2;
  
  modalCtx.strokeStyle = '#222';
  modalCtx.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const y = (height / 8) * i;
    modalCtx.beginPath();
    modalCtx.moveTo(0, y);
    modalCtx.lineTo(width, y);
    modalCtx.stroke();
  }
  
  const mode1Freq = eigenfreqs[0];
  const mode2Freq = eigenfreqs[1];
  
  const t = Date.now() / 1000;
  const amp1 = 30 * Math.sin(2 * Math.PI * mode1Freq * t);
  const amp2 = 30 * Math.sin(2 * Math.PI * mode2Freq * t + Math.PI / 4);
  
  const mode1X = width / 4;
  const mode2X = width * 3 / 4;
  
  modalCtx.strokeStyle = 'rgba(0, 212, 255, 0.3)';
  modalCtx.lineWidth = 2;
  modalCtx.beginPath();
  for (let i = 0; i < 20; i++) {
    const px = mode1X + (i - 10) * 5;
    const py = centerY + Math.sin((i / 20) * Math.PI * 2 + t * 5) * amp1 / 2;
    if (i === 0) modalCtx.moveTo(px, py);
    else modalCtx.lineTo(px, py);
  }
  modalCtx.stroke();
  
  modalCtx.fillStyle = 'rgba(0, 212, 255, 0.5)';
  modalCtx.beginPath();
  modalCtx.ellipse(mode1X + amp1 / 2, centerY, 20, 15, 0, 0, Math.PI * 2);
  modalCtx.fill();
  modalCtx.strokeStyle = '#00d4ff';
  modalCtx.lineWidth = 2;
  modalCtx.stroke();
  
  modalCtx.strokeStyle = 'rgba(255, 107, 107, 0.3)';
  modalCtx.lineWidth = 2;
  modalCtx.beginPath();
  for (let i = 0; i < 20; i++) {
    const px = mode2X + (i - 10) * 5;
    const py = centerY + Math.sin((i / 20) * Math.PI * 2 + t * 5) * amp2 / 2;
    if (i === 0) modalCtx.moveTo(px, py);
    else modalCtx.lineTo(px, py);
  }
  modalCtx.stroke();
  
  modalCtx.fillStyle = 'rgba(255, 107, 107, 0.5)';
  modalCtx.beginPath();
  modalCtx.ellipse(mode2X, centerY + amp2 / 2, 20, 15, 0, 0, Math.PI * 2);
  modalCtx.fill();
  modalCtx.strokeStyle = '#ff6b6b';
  modalCtx.lineWidth = 2;
  modalCtx.stroke();
  
  modalCtx.font = '12px monospace';
  modalCtx.fillStyle = '#00d4ff';
  modalCtx.fillText(`模态1 (驱动): ${mode1Freq.toFixed(1)} Hz`, mode1X - 60, centerY + 60);
  modalCtx.fillStyle = '#ff6b6b';
  modalCtx.fillText(`模态2 (检测): ${mode2Freq.toFixed(1)} Hz`, mode2X - 60, centerY + 60);
  
  modalCtx.strokeStyle = '#00d4ff';
  modalCtx.setLineDash([3, 3]);
  modalCtx.beginPath();
  modalCtx.moveTo(mode1X, centerY);
  modalCtx.lineTo(mode1X + amp1 / 2, centerY);
  modalCtx.stroke();
  modalCtx.setLineDash([]);
  
  modalCtx.fillStyle = '#00d4ff';
  modalCtx.fillText('→ X方向振动', mode1X + 10, centerY - 45);
  
  modalCtx.strokeStyle = '#ff6b6b';
  modalCtx.setLineDash([3, 3]);
  modalCtx.beginPath();
  modalCtx.moveTo(mode2X, centerY);
  modalCtx.lineTo(mode2X, centerY + amp2 / 2);
  modalCtx.stroke();
  modalCtx.setLineDash([]);
  
  modalCtx.fillStyle = '#ff6b6b';
  modalCtx.fillText('↓ Y方向振动', mode2X - 50, centerY + 50);
  
  const freqDiff = Math.abs(mode1Freq - mode2Freq);
  modalCtx.font = '11px monospace';
  modalCtx.fillStyle = '#ffcc00';
  modalCtx.fillText(`模态频率差: ${freqDiff.toFixed(2)} Hz`, centerX - 50, 25);
  
  const decouplingScore = freqDiff > 100 ? '良好' : freqDiff > 50 ? '一般' : '需优化';
  modalCtx.fillStyle = freqDiff > 100 ? '#00ff88' : freqDiff > 50 ? '#ffcc00' : '#ff6b6b';
  modalCtx.fillText(`模态解耦: ${decouplingScore}`, centerX - 40, 42);
}

document.getElementById('runPerformanceTest').addEventListener('click', async () => {
  const btn = document.getElementById('runPerformanceTest');
  const resultPanel = document.getElementById('testResultPanel');
  const resultContent = document.getElementById('testResultContent');
  
  btn.disabled = true;
  btn.textContent = '测试中...';
  resultPanel.style.display = 'block';
  resultContent.innerHTML = '<div style="color: #ffcc00;">正在执行性能测试，请稍候...</div>';
  
  try {
    const testParams = {
      mass: params.mass,
      kxx: params.stiffness,
      kyy: params.stiffness,
      kxy: params.couplingRatio * params.stiffness,
      cxx: params.damping,
      cyy: params.damping,
      temperature: params.temperature,
      dcBias: params.dcBias
    };
    
    const response = await fetch('/api/test/performance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testParams)
    });
    
    const result = await response.json();
    
    if (result.success) {
      const data = result.data;
      resultContent.innerHTML = `
        <div style="color: #00ff88; font-weight: bold; margin-bottom: 8px;">✅ 性能测试完成</div>
        <div class="status-item">
          <span class="label">综合评分:</span>
          <span style="color: ${data.overallScore > 80 ? '#00ff88' : data.overallScore > 60 ? '#ffcc00' : '#ff6b6b'}">
            ${data.overallScore.toFixed(1)}/100
          </span>
        </div>
        <div class="status-item">
          <span class="label">谐振频率:</span>
          <span class="value">${data.tests.frequencyResponse?.resonantFreq?.toFixed(1)} Hz</span>
        </div>
        <div class="status-item">
          <span class="label">品质因数 Q:</span>
          <span class="value q">${data.tests.frequencyResponse?.qualityFactor?.toFixed(1)}</span>
        </div>
        <div class="status-item">
          <span class="label">线性度 R²:</span>
          <span class="value">${data.tests.linearity?.rSquared?.toFixed(6)}</span>
        </div>
        <div class="status-item">
          <span class="label">交叉轴灵敏度:</span>
          <span class="value error">${data.tests.crossAxisSensitivity?.ratio?.toFixed(2)}%</span>
        </div>
        <div class="status-item">
          <span class="label">吸合电压:</span>
          <span class="value es">${data.tests.voltageEffect?.pullInVoltage?.toFixed(2)} V</span>
        </div>
      `;
    } else {
      resultContent.innerHTML = `<div style="color: #ff6b6b;">❌ 测试失败: ${result.error}</div>`;
    }
  } catch (error) {
    resultContent.innerHTML = `<div style="color: #ff6b6b;">❌ 错误: ${error.message}</div>`;
  } finally {
    btn.disabled = false;
    btn.textContent = '📊 性能测试';
  }
});

document.getElementById('runCalibration').addEventListener('click', async () => {
  const btn = document.getElementById('runCalibration');
  const resultPanel = document.getElementById('testResultPanel');
  const resultContent = document.getElementById('testResultContent');
  
  btn.disabled = true;
  btn.textContent = '校准中...';
  resultPanel.style.display = 'block';
  resultPanel.style.borderLeftColor = '#ff6bff';
  resultContent.innerHTML = '<div style="color: #ff6bff;">正在执行自动校准，请稍候...</div>';
  
  try {
    const calibParams = {
      mass: params.mass,
      kxx: params.stiffness,
      kyy: params.stiffness,
      kxy: params.couplingRatio * params.stiffness,
      cxx: params.damping,
      temperature: params.temperature
    };
    
    const response = await fetch('/api/calibration/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(calibParams)
    });
    
    const result = await response.json();
    
    if (result.success) {
      const data = result.data;
      const coeffs = data.verification?.calibrationCoefficients || {};
      resultContent.innerHTML = `
        <div style="color: #ff6bff; font-weight: bold; margin-bottom: 8px;">🔧 校准完成</div>
        <div class="status-item">
          <span class="label">校准状态:</span>
          <span style="color: ${data.verification?.status === 'pass' ? '#00ff88' : '#ffcc00'}">
            ${data.verification?.status === 'pass' ? '通过' : '警告'}
          </span>
        </div>
        <div class="status-item">
          <span class="label">零偏补偿:</span>
          <span class="value">${coeffs.biasCompensation?.toExponential(4)}</span>
        </div>
        <div class="status-item">
          <span class="label">增益修正:</span>
          <span class="value">${coeffs.gainCorrection?.toFixed(4)}</span>
        </div>
        <div class="status-item">
          <span class="label">正交补偿增益:</span>
          <span class="value error">
            ${data.steps?.find(s => s.name === 'quadrature')?.recommendedCompensationGain?.toFixed(4)}
          </span>
        </div>
        <div class="status-item">
          <span class="label">校准误差:</span>
          <span style="color: ${data.verification?.error < 5 ? '#00ff88' : '#ffcc00'}">
            ${data.verification?.error?.toFixed(2)}%
          </span>
        </div>
        <div style="margin-top: 8px; color: #888; font-size: 11px;">
          点击 <a href="#" onclick="applyCalibration()" style="color: #00d4ff;">应用校准系数</a>
        </div>
      `;
    } else {
      resultContent.innerHTML = `<div style="color: #ff6b6b;">❌ 校准失败: ${result.error}</div>`;
    }
  } catch (error) {
    resultContent.innerHTML = `<div style="color: #ff6b6b;">❌ 错误: ${error.message}</div>`;
  } finally {
    btn.disabled = false;
    btn.textContent = '🔧 自动校准';
  }
});

window.applyCalibration = function() {
  alert('校准系数应用功能 - 需结合实际硬件实现');
};

function animateModal() {
  drawModalAnalysis();
  requestAnimationFrame(animateModal);
}

loadHistory();
requestAnimationFrame(animate);
animateModal();

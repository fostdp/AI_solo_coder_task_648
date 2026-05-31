const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const db = require('./db');
const { GyroPerformanceTester, GyroCalibrator } = require('./gyroCalibrator.js');

const app = express();
const PORT = 8080;

app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, '../client')));

app.post('/api/parameters', (req, res) => {
  const { 
    drive_freq, angular_velocity, damping, stiffness, mass, 
    coupling_ratio, compensation_gain, temperature, beam_width, 
    dc_bias, num_fingers, kxy 
  } = req.body;
  const stmt = db.prepare(`INSERT INTO parameters 
    (drive_freq, angular_velocity, damping, stiffness, mass, 
     coupling_ratio, compensation_gain, temperature, beam_width, 
     dc_bias, num_fingers, kxy) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  stmt.run(
    drive_freq, angular_velocity, damping, stiffness, mass,
    coupling_ratio || 0.01, compensation_gain || 0, temperature || 300,
    beam_width || 10, dc_bias || 0, num_fingers || 100, kxy || 0.01,
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ id: this.lastID, message: '参数保存成功' });
    }
  );
  stmt.finalize();
});

app.post('/api/snapshots', (req, res) => {
  const { 
    drive_freq, angular_velocity, drive_displacement, sense_displacement, 
    sensitivity, quality_factor, quadrature_error, resonant_freq,
    drive_peak_freq, sense_peak_freq, spectrum_data, phase_shift,
    ted_damping, es_stiffness, temperature, dc_bias, eigenfreq1, eigenfreq2, pull_in_voltage
  } = req.body;
  
  const spectrumJson = spectrum_data ? JSON.stringify(spectrum_data) : null;
  
  const stmt = db.prepare(`INSERT INTO snapshots 
    (drive_freq, angular_velocity, drive_displacement, sense_displacement, 
     sensitivity, quality_factor, quadrature_error, resonant_freq,
     drive_peak_freq, sense_peak_freq, spectrum_data, phase_shift,
     ted_damping, es_stiffness, temperature, dc_bias, eigenfreq1, eigenfreq2, pull_in_voltage) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  
  stmt.run(
    drive_freq, angular_velocity, drive_displacement, sense_displacement,
    sensitivity, quality_factor, quadrature_error, resonant_freq,
    drive_peak_freq, sense_peak_freq, spectrumJson, phase_shift,
    ted_damping, es_stiffness, temperature, dc_bias, eigenfreq1, eigenfreq2, pull_in_voltage,
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ id: this.lastID, message: '快照保存成功' });
    }
  );
  stmt.finalize();
});

app.get('/api/parameters/history', (req, res) => {
  const limit = req.query.limit || 50;
  db.all('SELECT * FROM parameters ORDER BY created_at DESC LIMIT ?', [limit], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.get('/api/snapshots/history', (req, res) => {
  const limit = req.query.limit || 50;
  const includeSpectrum = req.query.includeSpectrum === 'true';
  
  const fields = includeSpectrum ? '*' : 
    'id, drive_freq, angular_velocity, drive_displacement, sense_displacement, sensitivity, quality_factor, quadrature_error, resonant_freq, drive_peak_freq, sense_peak_freq, phase_shift, ted_damping, es_stiffness, temperature, dc_bias, eigenfreq1, eigenfreq2, pull_in_voltage, timestamp';
  
  db.all(`SELECT ${fields} FROM snapshots ORDER BY timestamp DESC LIMIT ?`, [limit], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    rows.forEach(row => {
      if (row.spectrum_data) {
        try {
          row.spectrum_data = JSON.parse(row.spectrum_data);
        } catch (e) {
          row.spectrum_data = null;
        }
      }
    });
    res.json(rows);
  });
});

app.get('/api/snapshots/:id', (req, res) => {
  db.get('SELECT * FROM snapshots WHERE id = ?', [req.params.id], (err, row) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!row) {
      res.status(404).json({ error: '快照不存在' });
      return;
    }
    if (row.spectrum_data) {
      try {
        row.spectrum_data = JSON.parse(row.spectrum_data);
      } catch (e) {
        row.spectrum_data = null;
      }
    }
    res.json(row);
  });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'MEMS陀螺仪模拟服务器运行中' });
});

app.post('/api/test/performance', (req, res) => {
  try {
    const params = req.body || {};
    const tester = new GyroPerformanceTester(params);
    const results = tester.runFullTest();
    
    db.run(`INSERT INTO performance_tests 
      (timestamp, overall_score, resonant_freq, bandwidth, quality_factor, 
       sensitivity, linearity, cross_axis_sensitivity, 
       noise_density, bias_stability, pull_in_voltage, results_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        results.timestamp,
        results.overallScore,
        results.tests.frequencyResponse?.resonantFreq,
        results.tests.frequencyResponse?.bandwidth,
        results.tests.frequencyResponse?.qualityFactor,
        results.tests.linearity?.sensitivity,
        results.tests.linearity?.rSquared,
        results.tests.crossAxisSensitivity?.ratio,
        results.tests.noiseDensity?.noiseDensity,
        results.tests.biasStability?.biasStability,
        results.tests.voltageEffect?.pullInVoltage,
        JSON.stringify(results)
      ],
      function(err) {
        if (err) {
          console.warn('保存性能测试结果失败:', err.message);
        }
      }
    );
    
    res.json({
      success: true,
      message: '性能测试完成',
      data: results
    });
  } catch (error) {
    console.error('性能测试错误:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

app.get('/api/test/performance/history', (req, res) => {
  const limit = parseInt(req.query.limit) || 20;
  db.all(`SELECT id, timestamp, overall_score, resonant_freq, bandwidth, 
          quality_factor, sensitivity, linearity, cross_axis_sensitivity,
          noise_density, bias_stability, pull_in_voltage
          FROM performance_tests ORDER BY timestamp DESC LIMIT ?`,
    [limit],
    (err, rows) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json(rows);
    }
  );
});

app.get('/api/test/performance/:id', (req, res) => {
  db.get('SELECT * FROM performance_tests WHERE id = ?', [req.params.id], (err, row) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!row) {
      res.status(404).json({ error: '测试记录不存在' });
      return;
    }
    if (row.results_json) {
      try {
        row.results = JSON.parse(row.results_json);
      } catch (e) {
        row.results = null;
      }
      delete row.results_json;
    }
    res.json(row);
  });
});

app.post('/api/calibration/run', (req, res) => {
  try {
    const params = req.body || {};
    const calibrator = new GyroCalibrator(params);
    const calibration = calibrator.calibrate();
    
    db.run(`INSERT INTO calibration_records
      (timestamp, status, bias_compensation, gain_correction,
       quadrature_compensation, temperature_coefficient, overall_error, data_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        calibration.timestamp,
        calibration.verification?.status,
        calibration.verification?.calibrationCoefficients?.biasCompensation,
        calibration.verification?.calibrationCoefficients?.gainCorrection,
        calibration.steps?.find(s => s.name === 'quadrature')?.recommendedCompensationGain,
        calibration.steps?.find(s => s.name === 'temperature')?.temperatureCoefficient,
        calibration.verification?.error,
        JSON.stringify(calibration)
      ],
      function(err) {
        if (err) {
          console.warn('保存校准记录失败:', err.message);
        }
      }
    );
    
    res.json({
      success: true,
      message: '校准完成',
      data: calibration
    });
  } catch (error) {
    console.error('校准错误:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

app.get('/api/calibration/history', (req, res) => {
  const limit = parseInt(req.query.limit) || 20;
  db.all(`SELECT id, timestamp, status, bias_compensation, gain_correction,
          quadrature_compensation, temperature_coefficient, overall_error
          FROM calibration_records ORDER BY timestamp DESC LIMIT ?`,
    [limit],
    (err, rows) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json(rows);
    }
  );
});

app.get('/api/calibration/latest', (req, res) => {
  db.get(`SELECT * FROM calibration_records WHERE status = 'pass' 
          ORDER BY timestamp DESC LIMIT 1`,
    (err, row) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      if (!row) {
        res.json({ message: '暂无有效的校准记录' });
        return;
      }
      if (row.data_json) {
        try {
          row.data = JSON.parse(row.data_json);
        } catch (e) {
          row.data = null;
        }
        delete row.data_json;
      }
      res.json(row);
    }
  );
});

app.get('/api/system/info', (req, res) => {
  res.json({
    version: '1.0.0',
    name: 'MEMS Gyroscope Simulator',
    features: [
      '2-DOF微机械动力学模型',
      '热弹性阻尼 (TED) 模拟',
      '静电刚度效应',
      '正交刚度耦合',
      '科里奥利力检测',
      'FFT频谱分析',
      '自动性能测试',
      '自动校准算法'
    ],
    endpoints: {
      performance: '/api/test/performance',
      calibration: '/api/calibration/run',
      history: '/api/test/performance/history',
      calibrationHistory: '/api/calibration/history'
    }
  });
});

app.listen(PORT, () => {
  console.log(`MEMS陀螺仪模拟服务器运行在 http://localhost:${PORT}`);
});

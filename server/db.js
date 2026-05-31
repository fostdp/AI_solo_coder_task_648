const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'mems_gyro.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS parameters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    drive_freq REAL NOT NULL,
    angular_velocity REAL NOT NULL,
    damping REAL NOT NULL,
    stiffness REAL NOT NULL,
    mass REAL NOT NULL,
    coupling_ratio REAL DEFAULT 0.01,
    compensation_gain REAL DEFAULT 0,
    temperature REAL DEFAULT 300,
    beam_width REAL DEFAULT 10,
    dc_bias REAL DEFAULT 0,
    num_fingers REAL DEFAULT 100,
    kxy REAL DEFAULT 0.01,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    drive_freq REAL NOT NULL,
    angular_velocity REAL NOT NULL,
    drive_displacement REAL NOT NULL,
    sense_displacement REAL NOT NULL,
    sensitivity REAL NOT NULL,
    quality_factor REAL,
    quadrature_error REAL,
    resonant_freq REAL,
    drive_peak_freq REAL,
    sense_peak_freq REAL,
    spectrum_data TEXT,
    phase_shift REAL,
    ted_damping REAL,
    es_stiffness REAL,
    temperature REAL,
    dc_bias REAL,
    eigenfreq1 REAL,
    eigenfreq2 REAL,
    pull_in_voltage REAL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS performance_tests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    overall_score REAL,
    resonant_freq REAL,
    bandwidth REAL,
    quality_factor REAL,
    sensitivity REAL,
    linearity REAL,
    cross_axis_sensitivity REAL,
    noise_density REAL,
    bias_stability REAL,
    pull_in_voltage REAL,
    results_json TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS calibration_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    status TEXT,
    bias_compensation REAL,
    gain_correction REAL,
    quadrature_compensation REAL,
    temperature_coefficient REAL,
    overall_error REAL,
    data_json TEXT
  )`);
});

module.exports = db;

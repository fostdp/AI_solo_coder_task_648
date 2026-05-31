const http = require('http');

console.log('='.repeat(70));
console.log('后端API数据完整性测试');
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

function httpRequest(options, body = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, data });
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  console.log('\n【API测试1】保存参数包含耦合和补偿字段');
  console.log('-'.repeat(70));
  
  const paramsData = {
    drive_freq: 1000,
    angular_velocity: 10,
    damping: 0.01,
    stiffness: 100,
    mass: 0.001,
    coupling_ratio: 0.05,
    compensation_gain: 0.8
  };
  
  const paramsRes = await httpRequest({
    hostname: 'localhost',
    port: 8080,
    path: '/api/parameters',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, paramsData);
  
  recordTest(
    '参数保存API返回成功',
    paramsRes.status === 200 && paramsRes.data.id,
    `状态码: ${paramsRes.status}`
  );

  console.log('\n【API测试2】保存快照包含完整幅频特性数据');
  console.log('-'.repeat(70));
  
  const snapshotData = {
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
      frequencies: [100, 500, 1000, 1500, 2000],
      drive: [0.01, 0.1, 1.0, 0.3, 0.05],
      sense: [0.005, 0.05, 0.5, 0.15, 0.02]
    },
    phase_shift: 0.523
  };
  
  const snapRes = await httpRequest({
    hostname: 'localhost',
    port: 8080,
    path: '/api/snapshots',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, snapshotData);
  
  recordTest(
    '快照保存API返回成功',
    snapRes.status === 200 && snapRes.data.id,
    `状态码: ${snapRes.status}`
  );
  
  const snapshotId = snapRes.data.id;
  
  console.log('\n【API测试3】读取快照验证数据完整性');
  console.log('-'.repeat(70));
  
  const getSnapRes = await httpRequest({
    hostname: 'localhost',
    port: 8080,
    path: `/api/snapshots/${snapshotId}`,
    method: 'GET'
  });
  
  recordTest(
    '快照读取API返回成功',
    getSnapRes.status === 200,
    `状态码: ${getSnapRes.status}`
  );
  
  const savedSnapshot = getSnapRes.data;
  
  const amplitudeFields = [
    'quality_factor', 'quadrature_error', 'resonant_freq',
    'drive_peak_freq', 'sense_peak_freq', 'phase_shift'
  ];
  
  amplitudeFields.forEach(field => {
    recordTest(
      `快照包含幅频特性字段: ${field}`,
      savedSnapshot[field] !== undefined && savedSnapshot[field] !== null,
      `字段值: ${savedSnapshot[field]}`
    );
  });
  
  recordTest(
    '快照包含 spectrum_data 字段',
    savedSnapshot.spectrum_data !== null && typeof savedSnapshot.spectrum_data === 'object',
    `类型: ${typeof savedSnapshot.spectrum_data}`
  );
  
  if (savedSnapshot.spectrum_data) {
    recordTest(
      'spectrum_data 包含 frequencies 数组',
      Array.isArray(savedSnapshot.spectrum_data.frequencies),
      '不是数组'
    );
    recordTest(
      'spectrum_data 包含 drive 频谱数组',
      Array.isArray(savedSnapshot.spectrum_data.drive),
      '不是数组'
    );
    recordTest(
      'spectrum_data 包含 sense 频谱数组',
      Array.isArray(savedSnapshot.spectrum_data.sense),
      '不是数组'
    );
  }

  console.log('\n【API测试4】历史列表包含幅频特性摘要');
  console.log('-'.repeat(70));
  
  const historyRes = await httpRequest({
    hostname: 'localhost',
    port: 8080,
    path: '/api/snapshots/history?limit=5',
    method: 'GET'
  });
  
  recordTest(
    '历史列表API返回成功',
    historyRes.status === 200 && Array.isArray(historyRes.data),
    `状态码: ${historyRes.status}`
  );
  
  if (Array.isArray(historyRes.data) && historyRes.data.length > 0) {
    const firstItem = historyRes.data[0];
    
    recordTest(
      '历史列表包含 quality_factor 字段',
      firstItem.quality_factor !== undefined,
      '字段缺失'
    );
    recordTest(
      '历史列表包含 quadrature_error 字段',
      firstItem.quadrature_error !== undefined,
      '字段缺失'
    );
    recordTest(
      '历史列表包含 drive_peak_freq 字段',
      firstItem.drive_peak_freq !== undefined,
      '字段缺失'
    );
  }

  console.log('\n' + '='.repeat(70));
  console.log('API测试汇总报告');
  console.log('='.repeat(70));
  console.log(`总计: ${testResults.total} 项测试`);
  console.log(`通过: ${testResults.passed} 项`);
  console.log(`失败: ${testResults.failed} 项`);
  console.log(`通过率: ${((testResults.passed / testResults.total) * 100).toFixed(1)}%`);
  
  if (testResults.failures.length > 0) {
    console.log('\n失败用例明细:');
    testResults.failures.forEach((f, idx) => {
      console.log(`\n${idx + 1}. ${f.name}`);
      console.log(`   ${f.message}`);
    });
  }
  
  console.log('\n' + '='.repeat(70));
  
  process.exit(testResults.failed > 0 ? 1 : 0);
}

runTests().catch(err => {
  console.error('测试执行失败:', err.message);
  process.exit(1);
});

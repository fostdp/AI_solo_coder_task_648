# MEMS陀螺仪振动模拟 - 工程化版本

基于2自由度微机械动力学框架的MEMS陀螺仪全栈模拟系统，包含Docker容器化部署、后端自动测试/校准算法、前端振动模态动画和频谱分析仪。

## ✨ 主要特性

### 🔧 后端特性
- **2自由度微机械动力学引擎**：统一弹簧质量、阻尼、静电刚度框架
- **热弹性阻尼 (TED) 模型**：基于Zener理论，温度和尺寸效应
- **静电刚度模型**：梳齿电极负刚度效应，吸合电压计算
- **自动性能测试**：7项核心指标综合评估
- **自动校准算法**：零偏、灵敏度、正交误差、温度补偿
- **RESTful API**：完整的性能测试和校准接口

### 🎨 前端特性
- **实时振动动画**：Canvas驱动的MEMS陀螺质量块可视化
- **频谱分析仪**：FFT实时分析，峰值检测，SNR计算
- **振动模态分析**：驱动/检测模态动画，频率解耦评估
- **参数控制面板**：实时调节所有物理参数
- **历史记录**：参数和快照历史存储与展示

### 🐳 工程化特性
- **Docker多阶段构建**：最小化镜像体积，Alpine基础镜像
- **Docker Compose**：一键部署，资源限制，健康检查
- **自动健康检查**：服务可用性监控
- **数据持久化**：SQLite数据库卷存储

## 🚀 快速开始

### 方式1: Docker Compose (推荐)

```bash
# 构建并启动
docker-compose up -d --build

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down
```

访问: http://localhost:8080

### 方式2: 本地运行

```bash
# 安装依赖
npm install

# 启动服务
npm start

# 运行测试
npm test
```

访问: http://localhost:8080

## 📡 API 接口文档

### 系统信息
```http
GET /api/system/info
```
返回系统版本、功能列表、可用端点。

### 性能测试
```http
POST /api/test/performance
Content-Type: application/json

{
  "mass": 1e-6,
  "kxx": 100,
  "kyy": 100,
  "kxy": 1,
  "cxx": 0.001,
  "temperature": 300,
  "dcBias": 5
}
```

**响应示例**:
```json
{
  "success": true,
  "message": "性能测试完成",
  "data": {
    "timestamp": "2024-05-27T...",
    "overallScore": 78.5,
    "tests": {
      "frequencyResponse": { "resonantFreq": 1591.5, "qualityFactor": 1000 },
      "linearity": { "sensitivity": 1e-8, "rSquared": 0.99987 },
      "crossAxisSensitivity": { "ratio": 0.5 },
      "temperatureEffect": { "temperatureCoefficient": -0.05 },
      "voltageEffect": { "pullInVoltage": 16.36 },
      "noiseDensity": { "noiseDensity": 1e-12 },
      "biasStability": { "biasStability": 1e-10 }
    }
  }
}
```

### 自动校准
```http
POST /api/calibration/run
Content-Type: application/json

{
  "mass": 1e-6,
  "kxx": 100,
  "kxy": 0.5,
  "cxx": 0.001
}
```

**响应示例**:
```json
{
  "success": true,
  "message": "校准完成",
  "data": {
    "timestamp": "2024-05-27T...",
    "steps": [
      { "name": "bias", "compensation": -1.2e-9, "status": "pass" },
      { "name": "sensitivity", "gainCorrection": 0.985, "status": "pass" },
      { "name": "quadrature", "recommendedCompensationGain": 0.15, "status": "warn" },
      { "name": "temperature", "temperatureCoefficient": -5e-11, "status": "pass" }
    ],
    "verification": {
      "error": 1.23,
      "status": "pass",
      "calibrationCoefficients": {
        "biasCompensation": -1.2e-9,
        "gainCorrection": 0.985
      }
    }
  }
}
```

### 历史查询
```http
GET /api/test/performance/history?limit=20
GET /api/test/performance/:id
GET /api/calibration/history?limit=20
GET /api/calibration/latest
```

## 📊 性能测试指标

### 7项核心测试

| 测试项目 | 描述 | 关键参数 |
|---------|------|---------|
| 频率响应 | 扫频测试谐振特性 | 谐振频率、3dB带宽、Q值 |
| 输入输出线性度 | 角速度-检测位移关系 | 灵敏度、R²、非线性度 |
| 交叉轴灵敏度 | 正交耦合误差评估 | 耦合比、误差幅度 |
| 温度效应 | TED温度特性 | 温度系数、Q值变化 |
| 电压效应 | 静电刚度软ening | 吸合电压、频率漂移 |
| 噪声密度 | 输出噪声水平 | 标准差、噪声密度 |
| 零偏稳定性 | Allan方差分析 | 最小方差、平均时间 |

### 综合评分标准

| 评分范围 | 等级 | 说明 |
|---------|------|------|
| 85-100 | 优秀 | 高性能陀螺仪 |
| 70-85 | 良好 | 工业级应用 |
| 55-70 | 一般 | 消费级应用 |
| <55 | 需优化 | 设计迭代建议 |

## 🎯 校准算法流程

```
步骤1: 零偏校准
   └─ 零输入 → 测量输出 → 计算补偿值

步骤2: 灵敏度校准
   └─ 多输入点 → 线性拟合 → 增益修正系数

步骤3: 正交误差校准
   └─ 零角速度 → 测量正交误差 → 推荐补偿增益

步骤4: 温度补偿校准
   └─ 多温度点 → 特性曲线 → 补偿模型

步骤5: 综合验证
   └─ 应用校准 → 验证误差 → 结果评估
```

## 🏗️ 项目架构

```
├── client/                 # 前端代码
│   ├── index.html          # 主页面
│   ├── simulator.js        # 物理模型核心
│   └── app.js              # 前端逻辑
├── server/                 # 后端代码
│   ├── server.js           # Express服务器
│   ├── db.js               # 数据库配置
│   ├── gyroCalibrator.js   # 测试和校准模块
│   └── mems_gyro.db        # SQLite数据库
├── tests/                  # 测试文件
│   ├── gyroscope.test.js   # 物理模型测试
│   └── api.test.js         # API测试
├── Dockerfile              # Docker镜像定义
├── docker-compose.yml      # Compose配置
├── .dockerignore           # Docker忽略文件
├── package.json            # 项目配置
└── README.md               # 本文档
```

## 🧪 运行测试

```bash
# 运行所有测试
npm test

# 仅运行陀螺仪模型测试
node tests/gyroscope.test.js

# 仅运行API测试
node tests/api.test.js
```

## 🔧 物理模型参数

### 结构力学参数
| 参数 | 默认值 | 范围 | 单位 |
|-----|--------|------|------|
| 质量 m | 1e-6 | 1e-7 ~ 1e-5 | kg |
| 机械刚度 k | 100 | 10 ~ 500 | N/m |
| 机械阻尼 c | 0.001 | 0.0001 ~ 0.01 | Ns/m |

### TED参数
| 参数 | 默认值 | 范围 | 单位 |
|-----|--------|------|------|
| 温度 T | 300 | 200 ~ 400 | K |
| 梁宽 w | 10 | 1 ~ 50 | μm |

### 静电参数
| 参数 | 默认值 | 范围 | 单位 |
|-----|--------|------|------|
| DC偏压 Vdc | 0 | 0 ~ 10 | V |
| 梳齿对数 | 100 | 10 ~ 500 | - |

### 耦合参数
| 参数 | 默认值 | 范围 | 单位 |
|-----|--------|------|------|
| 耦合比 | 0.01 | 0 ~ 0.1 | - |
| 补偿增益 | 0 | 0 ~ 1 | - |

## 🐳 Docker优化说明

### 多阶段构建
- **Stage 1 (Builder)**: Node.js Alpine + npm ci --only=production
- **Stage 2 (Runner)**: Node.js Alpine + 生产依赖 + 源码
- **镜像体积**: ~200MB (相比标准Node镜像减少70%+)

### 安全配置
- 非root用户运行 (nodejs:nodejs)
- 资源限制: CPU 1.0, 内存 512MB
- 健康检查: 每30秒API探测

### 数据持久化
- SQLite数据库存储在Docker卷中
- 支持备份和迁移

## 📈 技术栈

**后端**:
- Node.js 18+
- Express.js
- SQLite3
- CORS / Body-parser

**前端**:
- HTML5 Canvas
- Vanilla JavaScript
- FFT频谱分析

**部署**:
- Docker / Docker Compose
- 多阶段构建
- 健康检查

## 🤝 常见问题

### Q: 为什么检测位移很小？
A: MEMS陀螺仪检测位移通常在纳米级别，这是正常现象。科里奥利力产生的位移与驱动振幅×角速度/质量成正比。

### Q: 如何提高Q值？
A: 降低机械阻尼（减小c）、提高温度（TED减小）、增加梁宽。

### Q: 吸合电压是什么？
A: 静电引力超过机械恢复力的临界电压，超过此电压电极会发生接触短路。

### Q: Docker启动后无法访问？
A: 检查端口8080是否被占用，或修改docker-compose.yml的端口映射。

## 📝 更新日志

### v1.0.0 (2024-05-27)
- ✅ 2自由度微机械动力学框架
- ✅ 热弹性阻尼模型
- ✅ 静电刚度效应
- ✅ 自动性能测试模块
- ✅ 自动校准算法
- ✅ 前端振动模态动画
- ✅ 频谱分析仪
- ✅ Docker多阶段构建
- ✅ Docker Compose部署

## 📄 许可证

MIT License

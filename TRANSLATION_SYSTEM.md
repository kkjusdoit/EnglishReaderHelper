# 翻译系统说明

## 🔄 翻译流程

扩展使用**三层翻译策略**，确保快速响应和高覆盖率：

### 1️⃣ **本地词典（即时）**
- **响应时间**: 0ms
- **词汇量**: 100+ 常用词
- **优势**: 离线可用，无需网络
- **覆盖**: 新闻、学术、科技、政治等常见词汇

### 2️⃣ **在线API（3秒超时）**
- **主API**: MyMemory Translation
  - 免费，每日1000词
  - 响应快（通常<1秒）
  
- **备用API**: Google Translate
  - 非官方接口
  - 响应极快（<500ms）

### 3️⃣ **缓存机制**
- 已翻译的词汇会被缓存
- 下次悬浮立即显示
- 刷新页面后缓存清空

## ⚡ 性能优化

### 为什么之前会"加载很久"？

**旧版本问题：**
```javascript
// ❌ 旧代码：等待API响应才显示
async getWordInfo(word) {
  const response = await fetch(api);  // 可能需要5-10秒
  return translation;
}
```

**新版本优化：**
```javascript
// ✅ 新代码：立即显示本地翻译
async getWordInfo(word) {
  // 1. 先检查本地词典（0ms）
  if (localDict[word]) return localDict[word];
  
  // 2. 显示"正在翻译..."
  // 3. 后台异步获取（3秒超时）
  fetchWithTimeout(word, 3000);
}
```

## 📊 翻译来源优先级

```
1. 缓存 (0ms)
   ↓ 未命中
2. 本地词典 (0ms)
   ↓ 未找到
3. MyMemory API (500-2000ms)
   ↓ 失败
4. Google Translate (200-1000ms)
   ↓ 失败
5. 显示"翻译服务暂时不可用"
```

## 🎯 本地词典覆盖范围

### 新闻类 (20词)
- rage, bait, provocative, inflammatory
- discourse, engagement, outrage, manipulate
- amplify, divisive, prevalent, crisis
- political, economic, election, campaign
- ...

### 学术类 (30词)
- phenomenon, paradigm, methodology
- epistemological, contemporary, systematic
- juxtaposition, dichotomy, quintessential
- metamorphosis, ubiquitous, transcendental
- ...

### 科技类 (15词)
- algorithm, artificial, intelligence
- machine, learning, neural, network
- data, model, training, prediction
- optimization, infrastructure
- ...

### 常用词 (40词)
- important, different, possible, available
- include, provide, require, consider
- suggest, develop, create, establish
- ...

## 🔧 如何扩展本地词典

### 方法1: 编辑代码
```javascript
// 在 content.js 的 getLocalTranslation() 中添加
const translations = {
  'yourword': '你的翻译',
  'another': '另一个翻译'
};
```

### 方法2: 使用配置文件（未来功能）
```json
{
  "customTranslations": {
    "technical": "技术的",
    "framework": "框架"
  }
}
```

## ⏱️ 超时处理

### 为什么设置3秒超时？

- **太短**（<1秒）: 网络慢时会频繁超时
- **太长**（>5秒）: 用户体验差，等待时间长
- **3秒**: 平衡点，大部分请求能完成

### 超时后会怎样？

1. 显示"翻译超时"
2. 下次悬浮会重新尝试
3. 不影响其他功能

## 🌐 API限制说明

### MyMemory
- **免费额度**: 1000词/天（匿名）
- **注册后**: 10000词/天
- **限制**: 超出后返回错误

### Google Translate
- **免费额度**: 无明确限制
- **风险**: 非官方接口，可能随时失效
- **建议**: 作为备用方案

## 💡 使用建议

### 对于常见词汇
- ✅ 响应极快（本地词典）
- ✅ 翻译准确
- ✅ 离线可用

### 对于生僻词汇
- ⏳ 首次需要1-3秒
- ✅ 后续立即显示（缓存）
- ⚠️ 可能翻译不准确

### 对于专业术语
- ⏳ 需要在线翻译
- ⚠️ 可能翻译为通用含义
- 💡 建议：手动添加到本地词典

## 🔍 调试信息

### 查看翻译来源
打开控制台（F12），查看日志：
```
[ERH] Translation from MyMemory: 现象
[ERH] Translation timeout for: obscure
[ERH] Using local translation: phenomenon
```

### 查看缓存状态
```javascript
// 在控制台运行
console.log(readingHelper.translationCache.size);
// 输出缓存的单词数量
```

## 📈 未来改进计划

1. **扩展本地词典到1000+词**
2. **支持用户自定义词典**
3. **添加离线词典包**
4. **支持更多翻译API**
5. **智能预加载（预测用户会查的词）**
6. **支持词根词缀分析**

## ❓ 常见问题

### Q: 为什么有些词一直显示"正在翻译..."？
A: 可能是：
1. 网络连接问题
2. API服务暂时不可用
3. 超过API每日限额

**解决方法**：
- 检查网络连接
- 等待几分钟后重试
- 手动添加到本地词典

### Q: 翻译不准确怎么办？
A: 在线API的翻译质量有限，建议：
1. 查看原文例句理解含义
2. 使用专业词典（如有道、欧路）
3. 贡献准确翻译到本地词典

### Q: 能否离线使用？
A: 部分可以：
- ✅ 本地词典100+词可离线使用
- ❌ 其他词汇需要网络
- 💡 未来会添加离线词典包

### Q: 如何提高翻译速度？
A: 
1. 使用有线网络（比WiFi快）
2. 常用词会自动缓存
3. 扩展本地词典
4. 预加载常见词汇（未来功能）

// Options Page Script

document.addEventListener('DOMContentLoaded', async () => {
  // 加载当前设置
  await loadSettings();
  
  // 绑定事件
  setupEventListeners();
});

async function loadSettings() {
  const result = await chrome.storage.local.get([
    'vocabularyLevel',
    'isEnabled',
    'userSettings',
    'youdaoAppKey',
    'youdaoAppSecret'
  ]);
  
  // 设置词汇量
  const vocabLevel = result.vocabularyLevel || 4000;
  document.getElementById('vocabularyLevel').value = vocabLevel;
  document.getElementById('vocabValue').textContent = vocabLevel;
  
  // 设置开关
  document.getElementById('isEnabled').checked = result.isEnabled !== false;
  
  // 用户设置
  const userSettings = result.userSettings || {};
  document.getElementById('autoDetect').checked = userSettings.autoDetect !== false;
  document.getElementById('showPhonetic').checked = userSettings.showPhonetic !== false;
  document.getElementById('showExample').checked = userSettings.showExample !== false;
  document.getElementById('highlightColor').value = userSettings.highlightColor || '#ffd700';
  
  // API设置
  document.getElementById('youdaoAppKey').value = result.youdaoAppKey || '';
  document.getElementById('youdaoAppSecret').value = result.youdaoAppSecret || '';
}

function setupEventListeners() {
  // 词汇量滑块
  document.getElementById('vocabularyLevel').addEventListener('input', (e) => {
    document.getElementById('vocabValue').textContent = e.target.value;
  });
  
  // 保存按钮
  document.getElementById('saveSettings').addEventListener('click', saveSettings);
  
  // 测试API按钮
  document.getElementById('testApi').addEventListener('click', testApi);
  
  // 清除数据按钮
  document.getElementById('clearData').addEventListener('click', clearData);
  
  // 导出数据按钮
  document.getElementById('exportData').addEventListener('click', exportData);
}

async function saveSettings() {
  const settings = {
    vocabularyLevel: parseInt(document.getElementById('vocabularyLevel').value),
    isEnabled: document.getElementById('isEnabled').checked,
    userSettings: {
      autoDetect: document.getElementById('autoDetect').checked,
      showPhonetic: document.getElementById('showPhonetic').checked,
      showExample: document.getElementById('showExample').checked,
      highlightColor: document.getElementById('highlightColor').value
    },
    youdaoAppKey: document.getElementById('youdaoAppKey').value,
    youdaoAppSecret: document.getElementById('youdaoAppSecret').value
  };
  
  await chrome.storage.local.set(settings);
  
  // 通知所有标签页更新设置
  const tabs = await chrome.tabs.query({});
  tabs.forEach(tab => {
    chrome.tabs.sendMessage(tab.id, {
      action: 'settingsUpdated',
      settings: settings
    }).catch(() => {});
  });
  
  showStatus('设置已保存！', 'success');
}

async function testApi() {
  const appKey = document.getElementById('youdaoAppKey').value;
  const appSecret = document.getElementById('youdaoAppSecret').value;
  
  if (!appKey || !appSecret) {
    showStatus('请填写API Key和Secret', 'error');
    return;
  }
  
  // 测试翻译 "test"
  try {
    const response = await fetch('https://openapi.youdao.com/api', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        q: 'test',
        from: 'EN',
        to: 'zh-CHS',
        appKey: appKey,
        salt: Date.now(),
        sign: generateSign('test', appKey, appSecret, Date.now())
      })
    });
    
    if (response.ok) {
      showStatus('API测试成功！', 'success');
    } else {
      showStatus('API测试失败，请检查密钥', 'error');
    }
  } catch (error) {
    showStatus('API测试失败：' + error.message, 'error');
  }
}

function generateSign(query, appKey, appSecret, salt) {
  // 有道API签名生成（简化版）
  const str = appKey + query + salt + appSecret;
  // 这里需要MD5加密，暂时返回空
  return '';
}

async function clearData() {
  if (confirm('确定要清除所有收藏的单词吗？此操作不可恢复！')) {
    await chrome.storage.local.set({ collectedWords: [] });
    showStatus('数据已清除', 'success');
  }
}

async function exportData() {
  const result = await chrome.storage.local.get('collectedWords');
  const words = result.collectedWords || [];
  
  const blob = new Blob([JSON.stringify(words, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'english-reading-helper-words.json';
  a.click();
  URL.revokeObjectURL(url);
  
  showStatus(`已导出 ${words.length} 个单词`, 'success');
}

function showStatus(message, type) {
  const status = document.getElementById('status');
  status.textContent = message;
  status.className = 'status ' + type;
  
  setTimeout(() => {
    status.className = 'status';
  }, 3000);
}

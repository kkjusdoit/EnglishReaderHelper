// Popup Script

document.addEventListener('DOMContentLoaded', async () => {
  // 初始化
  await loadSettings();
  await loadStatistics();
  await loadRecentWords();
  
  // 绑定事件
  setupEventListeners();
});

// 加载设置
async function loadSettings() {
  const settings = await chrome.storage.local.get([
    'isEnabled',
    'vocabularyLevel',
    'userSettings'
  ]);
  
  // 加载设置
  const result = await chrome.storage.local.get(['vocabularyLevel', 'isEnabled', 'userSettings', 'collectedWords']);
  
  // 设置开关状态
  document.getElementById('enableToggle').checked = settings.isEnabled !== false;
  
  // 设置词汇量滑块
  // 默认6000（适合母语者或高级学习者）
  const vocabularyLevel = result.vocabularyLevel || 6000;
  document.getElementById('vocabularyLevel').value = vocabularyLevel;
  document.getElementById('vocabularyValue').textContent = vocabularyLevel;
  updateLevelDescription(vocabularyLevel);
  
  // 设置其他选项
  const userSettings = settings.userSettings || {};
  document.getElementById('autoDetect').checked = userSettings.autoDetect !== false;
  document.getElementById('showPhonetic').checked = userSettings.showPhonetic !== false;
  document.getElementById('showExample').checked = userSettings.showExample !== false;
}

// 加载统计信息
async function loadStatistics() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getStatistics' });
    
    if (response) {
      document.getElementById('todayWords').textContent = response.todayWords || 0;
      document.getElementById('totalWords').textContent = response.totalWords || 0;
      document.getElementById('weekWords').textContent = response.weekWords || 0;
      document.getElementById('readingStreak').textContent = response.readingStreak || 0;
    }
  } catch (error) {
    console.error('Failed to load statistics:', error);
  }
}

// 加载最近收藏的单词
async function loadRecentWords() {
  const result = await chrome.storage.local.get('collectedWords');
  const words = result.collectedWords || [];
  
  const recentWordsContainer = document.getElementById('recentWords');
  
  if (words.length === 0) {
    recentWordsContainer.innerHTML = '<div class="empty-state">暂无收藏的单词</div>';
    return;
  }
  
  // 显示最近5个单词
  const recentWords = words.slice(-5).reverse();
  recentWordsContainer.innerHTML = recentWords.map(word => `
    <div class="word-item">
      <div>
        <div class="word-text">${word.word}</div>
        <div class="word-translation">${word.translation || '暂无翻译'}</div>
      </div>
      <div class="word-date">${formatDate(word.timestamp)}</div>
    </div>
  `).join('');
}

// 设置事件监听器
function setupEventListeners() {
  // 开关切换
  document.getElementById('enableToggle').addEventListener('change', async (e) => {
    const isEnabled = e.target.checked;
    await chrome.storage.local.set({ isEnabled });
    
    // 通知所有标签页
    const tabs = await chrome.tabs.query({});
    tabs.forEach(tab => {
      chrome.tabs.sendMessage(tab.id, { action: 'toggleHelper' }).catch(() => {});
    });
  });
  
  // 词汇量滑块
  document.getElementById('vocabularyLevel').addEventListener('input', (e) => {
    const value = e.target.value;
    document.getElementById('vocabularyValue').textContent = value;
    updateLevelDescription(value);
  });
  
  document.getElementById('vocabularyLevel').addEventListener('change', async (e) => {
    const level = parseInt(e.target.value);
    await chrome.storage.local.set({ vocabularyLevel: level });
    
    // 通知所有标签页更新
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, {
        action: 'updateVocabularyLevel',
        level: level
      }).catch(() => {});
    }
  });
  
  // 快速设置选项
  document.getElementById('autoDetect').addEventListener('change', async (e) => {
    await updateUserSetting('autoDetect', e.target.checked);
  });
  
  document.getElementById('showPhonetic').addEventListener('change', async (e) => {
    await updateUserSetting('showPhonetic', e.target.checked);
  });
  
  document.getElementById('showExample').addEventListener('change', async (e) => {
    await updateUserSetting('showExample', e.target.checked);
  });
  
  // 查看所有单词
  document.getElementById('viewAllWords').addEventListener('click', () => {
    showWordsModal();
  });
  
  // 导出单词
  document.getElementById('exportWords').addEventListener('click', () => {
    showExportModal();
  });
  
  // 设置按钮
  document.getElementById('settings').addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });
  
  // 导出模态框
  document.querySelectorAll('.export-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const format = e.target.dataset.format;
      await exportWords(format);
    });
  });
  
  // 关闭模态框
  document.getElementById('closeExport').addEventListener('click', () => {
    document.getElementById('exportModal').classList.remove('show');
  });
  
  document.getElementById('closeWords').addEventListener('click', () => {
    document.getElementById('wordsModal').classList.remove('show');
  });
  
  // 搜索功能
  document.getElementById('searchWord').addEventListener('input', (e) => {
    filterWords(e.target.value);
  });
}

// 更新词汇量级别描述
function updateLevelDescription(level) {
  const descriptions = {
    1000: '初级水平 - 基础词汇',
    1500: '初级水平 - 日常词汇',
    2000: '初中级水平 - 高中词汇',
    2500: '中级水平 - 大学入门',
    3000: '中级水平 - 大学基础',
    3500: '中级水平 - 大学四级',
    4000: '中级水平 - 大学四级词汇量',
    4500: '中高级水平 - 大学六级',
    5000: '中高级水平 - 大学六级词汇量',
    5500: '高级水平 - 专业词汇',
    6000: '高级水平 - 研究生水平',
    6500: '高级水平 - GRE基础',
    7000: '高级水平 - GRE词汇',
    7500: '专家水平 - 学术词汇',
    8000: '专家水平 - 专业学术',
    8500: '专家水平 - 高级学术',
    9000: '专家水平 - 学者水平',
    9500: '母语水平 - 接近母语',
    10000: '母语水平 - 母语者词汇量'
  };
  
  const description = descriptions[level] || `${level} 词汇量`;
  document.getElementById('levelDescription').textContent = description;
}

// 更新用户设置
async function updateUserSetting(key, value) {
  const result = await chrome.storage.local.get('userSettings');
  const userSettings = result.userSettings || {};
  userSettings[key] = value;
  await chrome.storage.local.set({ userSettings });
}

// 显示导出模态框
function showExportModal() {
  document.getElementById('exportModal').classList.add('show');
}

// 显示单词列表模态框
async function showWordsModal() {
  const modal = document.getElementById('wordsModal');
  modal.classList.add('show');
  
  // 加载所有单词
  const result = await chrome.storage.local.get('collectedWords');
  const words = result.collectedWords || [];
  
  const container = document.getElementById('allWordsList');
  
  if (words.length === 0) {
    container.innerHTML = '<div class="empty-state">暂无收藏的单词</div>';
    return;
  }
  
  // 按时间倒序排列
  const sortedWords = words.slice().reverse();
  
  container.innerHTML = sortedWords.map(word => `
    <div class="word-card" data-word="${word.word}">
      <div class="word-card-header">
        <div class="word-card-word">${word.word}</div>
        <div class="word-card-actions">
          <button class="word-card-btn" onclick="reviewWord('${word.word}')">复习</button>
          <button class="word-card-btn" onclick="deleteWord('${word.word}')">删除</button>
        </div>
      </div>
      <div class="word-card-definition">${word.definition || '暂无定义'}</div>
      <div class="word-card-translation">${word.translation || '暂无翻译'}</div>
      <div class="word-card-example">${word.example || '暂无例句'}</div>
    </div>
  `).join('');
}

// 导出单词
async function exportWords(format) {
  const response = await chrome.runtime.sendMessage({ action: 'exportWords' });
  
  if (!response) {
    alert('导出失败，请重试');
    return;
  }
  
  let content, filename, mimeType;
  
  switch (format) {
    case 'csv':
      content = response.csv;
      filename = 'vocabulary.csv';
      mimeType = 'text/csv';
      break;
    case 'anki':
      content = response.anki;
      filename = 'vocabulary_anki.txt';
      mimeType = 'text/plain';
      break;
    case 'json':
      content = response.json;
      filename = 'vocabulary.json';
      mimeType = 'application/json';
      break;
  }
  
  // 创建下载链接
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  
  // 关闭模态框
  document.getElementById('exportModal').classList.remove('show');
  
  // 显示成功提示
  showToast('导出成功！');
}

// 过滤单词
function filterWords(query) {
  const cards = document.querySelectorAll('.word-card');
  const lowerQuery = query.toLowerCase();
  
  cards.forEach(card => {
    const word = card.dataset.word.toLowerCase();
    if (word.includes(lowerQuery)) {
      card.style.display = 'block';
    } else {
      card.style.display = 'none';
    }
  });
}

// 复习单词
window.reviewWord = function(word) {
  // 可以跳转到复习页面或显示复习卡片
  console.log('Review word:', word);
  showToast(`开始复习: ${word}`);
};

// 删除单词
window.deleteWord = async function(word) {
  if (!confirm(`确定要删除单词 "${word}" 吗？`)) {
    return;
  }
  
  const result = await chrome.storage.local.get('collectedWords');
  let words = result.collectedWords || [];
  
  // 过滤掉要删除的单词
  words = words.filter(w => w.word !== word);
  
  // 保存更新后的列表
  await chrome.storage.local.set({ collectedWords: words });
  
  // 更新UI
  document.querySelector(`[data-word="${word}"]`).remove();
  
  // 刷新统计和最近单词
  await loadStatistics();
  await loadRecentWords();
  
  showToast('删除成功！');
};

// 显示提示
function showToast(message) {
  const toast = document.createElement('div');
  toast.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: #333;
    color: white;
    padding: 12px 20px;
    border-radius: 6px;
    box-shadow: 0 4px 6px rgba(0,0,0,0.1);
    z-index: 10000;
    animation: slideIn 0.3s ease;
  `;
  toast.textContent = message;
  document.body.appendChild(toast);
  
  setTimeout(() => {
    toast.style.animation = 'slideOut 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 2000);
}

// 格式化日期
function formatDate(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now - date;
  
  if (diff < 60000) {
    return '刚刚';
  } else if (diff < 3600000) {
    return `${Math.floor(diff / 60000)}分钟前`;
  } else if (diff < 86400000) {
    return `${Math.floor(diff / 3600000)}小时前`;
  } else if (diff < 604800000) {
    return `${Math.floor(diff / 86400000)}天前`;
  } else {
    return date.toLocaleDateString('zh-CN');
  }
}

// 添加动画样式
const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
  
  @keyframes slideOut {
    from {
      transform: translateX(0);
      opacity: 1;
    }
    to {
      transform: translateX(100%);
      opacity: 0;
    }
  }
`;
document.head.appendChild(style);

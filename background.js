// Background Service Worker

// 初始化存储
chrome.runtime.onInstalled.addListener(() => {
  // 设置默认值
  chrome.storage.local.set({
    vocabularyLevel: 4000,
    isEnabled: true,
    collectedWords: [],
    userSettings: {
      autoDetect: true,
      highlightColor: '#ffd700',
      showPhonetic: true,
      showExample: true
    }
  });

  // 创建右键菜单
  chrome.contextMenus.create({
    id: 'translateSelection',
    title: '翻译选中文本',
    contexts: ['selection']
  });

  chrome.contextMenus.create({
    id: 'addToVocabulary',
    title: '添加到生词本',
    contexts: ['selection']
  });
});

// 处理右键菜单点击
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'translateSelection') {
    const selectedText = info.selectionText;
    chrome.tabs.sendMessage(tab.id, {
      action: 'translateText',
      text: selectedText
    });
  } else if (info.menuItemId === 'addToVocabulary') {
    const selectedText = info.selectionText;
    chrome.tabs.sendMessage(tab.id, {
      action: 'addToVocabulary',
      text: selectedText
    });
  }
});

// 处理来自content script的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  switch (request.action) {
    case 'wordCollected':
      handleWordCollection(request.data);
      sendResponse({ success: true });
      break;
      
    case 'getStatistics':
      getReadingStatistics().then(stats => {
        sendResponse(stats);
      });
      return true; // 保持消息通道开放
      
    case 'exportWords':
      exportCollectedWords().then(result => {
        sendResponse(result);
      });
      return true;
      
    case 'syncWithCloud':
      syncWithCloud().then(result => {
        sendResponse(result);
      });
      return true;
  }
});

// 处理收藏单词
async function handleWordCollection(wordData) {
  // 获取现有的收藏
  const result = await chrome.storage.local.get('collectedWords');
  let collectedWords = result.collectedWords || [];
  
  // 检查是否已存在
  const existingIndex = collectedWords.findIndex(w => w.word === wordData.word);
  
  if (existingIndex === -1) {
    // 添加新单词
    collectedWords.push(wordData);
  } else {
    // 更新现有单词（可能有新的例句）
    collectedWords[existingIndex] = {
      ...collectedWords[existingIndex],
      examples: [
        ...(collectedWords[existingIndex].examples || []),
        {
          sentence: wordData.example,
          url: wordData.url,
          timestamp: wordData.timestamp
        }
      ]
    };
  }
  
  // 保存更新后的列表
  await chrome.storage.local.set({ collectedWords });
  
  // 更新徽章显示收藏数量
  chrome.action.setBadgeText({
    text: collectedWords.length.toString()
  });
  
  chrome.action.setBadgeBackgroundColor({
    color: '#4CAF50'
  });
}

// 获取阅读统计
async function getReadingStatistics() {
  const result = await chrome.storage.local.get(['collectedWords', 'readingHistory']);
  const collectedWords = result.collectedWords || [];
  const readingHistory = result.readingHistory || [];
  
  // 计算统计数据
  const stats = {
    totalWords: collectedWords.length,
    todayWords: collectedWords.filter(w => {
      const today = new Date().toDateString();
      return new Date(w.timestamp).toDateString() === today;
    }).length,
    weekWords: collectedWords.filter(w => {
      const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      return w.timestamp > weekAgo;
    }).length,
    mostCommonWords: getMostCommonWords(collectedWords),
    readingStreak: calculateReadingStreak(readingHistory),
    vocabularyGrowth: calculateVocabularyGrowth(collectedWords)
  };
  
  return stats;
}

// 计算最常见的生词
function getMostCommonWords(words) {
  const wordCount = {};
  words.forEach(w => {
    wordCount[w.word] = (wordCount[w.word] || 0) + 1;
  });
  
  return Object.entries(wordCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word, count]) => ({ word, count }));
}

// 计算阅读连续天数
function calculateReadingStreak(history) {
  if (!history || history.length === 0) return 0;
  
  const dates = history.map(h => new Date(h.date).toDateString());
  const uniqueDates = [...new Set(dates)].sort();
  
  let streak = 0;
  let currentStreak = 1;
  
  for (let i = 1; i < uniqueDates.length; i++) {
    const prevDate = new Date(uniqueDates[i - 1]);
    const currDate = new Date(uniqueDates[i]);
    const dayDiff = (currDate - prevDate) / (1000 * 60 * 60 * 24);
    
    if (dayDiff === 1) {
      currentStreak++;
    } else {
      streak = Math.max(streak, currentStreak);
      currentStreak = 1;
    }
  }
  
  return Math.max(streak, currentStreak);
}

// 计算词汇量增长
function calculateVocabularyGrowth(words) {
  const growth = {};
  
  words.forEach(w => {
    const date = new Date(w.timestamp).toISOString().split('T')[0];
    growth[date] = (growth[date] || 0) + 1;
  });
  
  // 累积增长
  let total = 0;
  const cumulativeGrowth = Object.entries(growth)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, count]) => {
      total += count;
      return { date, total, daily: count };
    });
  
  return cumulativeGrowth;
}

// 导出收藏的单词
async function exportCollectedWords() {
  const result = await chrome.storage.local.get('collectedWords');
  const words = result.collectedWords || [];
  
  // 生成CSV格式
  const csv = [
    'Word,Definition,Translation,Example,Date',
    ...words.map(w => {
      return [
        w.word,
        w.definition || '',
        w.translation || '',
        w.example || '',
        new Date(w.timestamp).toLocaleDateString()
      ].map(field => `"${field}"`).join(',');
    })
  ].join('\n');
  
  // 生成Anki格式
  const anki = words.map(w => {
    return [
      w.word,
      `${w.definition}<br>${w.translation}<br><i>${w.example}</i>`
    ].join('\t');
  }).join('\n');
  
  return {
    csv,
    anki,
    json: JSON.stringify(words, null, 2)
  };
}

// 云同步功能（示例）
async function syncWithCloud() {
  // 这里可以集成实际的云服务API
  // 比如使用Google Drive API或其他云存储服务
  
  const result = await chrome.storage.local.get(['collectedWords', 'userSettings']);
  
  // 模拟同步过程
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        success: true,
        message: '同步成功',
        syncedWords: result.collectedWords?.length || 0
      });
    }, 1000);
  });
}

// 监听标签页更新
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    // 记录阅读历史
    if (tab.url.startsWith('http')) {
      updateReadingHistory(tab.url, tab.title);
    }
  }
});

// 更新阅读历史
async function updateReadingHistory(url, title) {
  const result = await chrome.storage.local.get('readingHistory');
  let history = result.readingHistory || [];
  
  // 添加新记录
  history.push({
    url,
    title,
    date: Date.now()
  });
  
  // 只保留最近30天的记录
  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  history = history.filter(h => h.date > thirtyDaysAgo);
  
  await chrome.storage.local.set({ readingHistory: history });
}

// 定期清理缓存
chrome.alarms.create('cleanupCache', { periodInMinutes: 60 });

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'cleanupCache') {
    cleanupOldData();
  }
});

// 清理旧数据
async function cleanupOldData() {
  const result = await chrome.storage.local.get(['translationCache', 'tempData']);
  
  // 清理超过7天的翻译缓存
  if (result.translationCache) {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const filteredCache = Object.entries(result.translationCache)
      .filter(([_, data]) => data.timestamp > weekAgo)
      .reduce((acc, [key, value]) => {
        acc[key] = value;
        return acc;
      }, {});
    
    await chrome.storage.local.set({ translationCache: filteredCache });
  }
}

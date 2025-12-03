// Content Script - 核心词汇识别和标注逻辑

class EnglishReadingHelper {
  constructor() {
    this.vocabularyLevel = 2000; // 默认词汇量级别 - 调低以识别更多生词
    this.wordFrequencyData = null;
    this.collectedWords = new Map();
    this.translationCache = new Map();
    this.tooltip = null;
    this.isEnabled = true;
    
    this.init();
  }

  async init() {
    console.log('[ERH] Initializing English Reading Helper...');
    
    // 加载用户设置
    await this.loadUserSettings();
    
    // 加载词频数据
    await this.loadWordFrequencyData();
    
    // 创建提示框
    this.createTooltip();
    
    // 延迟处理页面以确保DOM加载完成
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        this.processPage();
      });
    } else {
      // DOM已加载，延迟执行以确保页面渲染完成
      setTimeout(() => this.processPage(), 500);
    }
    
    // 监听动态内容变化
    this.observePageChanges();
    
    // 监听消息
    this.setupMessageListeners();
    
    console.log('[ERH] Initialization complete');
  }

  async loadUserSettings() {
    const result = await chrome.storage.local.get(['vocabularyLevel', 'isEnabled', 'collectedWords']);
    if (result.vocabularyLevel) {
      this.vocabularyLevel = result.vocabularyLevel;
    }
    if (result.isEnabled !== undefined) {
      this.isEnabled = result.isEnabled;
    }
    if (result.collectedWords) {
      this.collectedWords = new Map(result.collectedWords);
    }
  }

  async loadWordFrequencyData() {
    try {
      const response = await fetch(chrome.runtime.getURL('data/word-frequency.json'));
      this.wordFrequencyData = await response.json();
      console.log('[ERH] Word frequency data loaded:', Object.keys(this.wordFrequencyData).length, 'words');
    } catch (error) {
      console.error('[ERH] Failed to load word frequency data:', error);
      // 使用内置的基础词频数据
      this.wordFrequencyData = this.getBasicWordFrequency();
      console.log('[ERH] Using basic frequency data');
    }
  }

  getBasicWordFrequency() {
    // 基础高频词汇列表（前3000个最常用词）
    return {
      "the": 1, "be": 2, "to": 3, "of": 4, "and": 5, "a": 6, "in": 7, "that": 8,
      "have": 9, "i": 10, "it": 11, "for": 12, "not": 13, "on": 14, "with": 15,
      "he": 16, "as": 17, "you": 18, "do": 19, "at": 20, "this": 21, "but": 22,
      "his": 23, "by": 24, "from": 25, "they": 26, "we": 27, "say": 28, "her": 29,
      "she": 30, "or": 31, "an": 32, "will": 33, "my": 34, "one": 35, "all": 36,
      "would": 37, "there": 38, "their": 39, "what": 40, "so": 41, "up": 42,
      "out": 43, "if": 44, "about": 45, "who": 46, "get": 47, "which": 48,
      "go": 49, "me": 50, "when": 51, "make": 52, "can": 53, "like": 54,
      "time": 55, "no": 56, "just": 57, "him": 58, "know": 59, "take": 60,
      "people": 61, "into": 62, "year": 63, "your": 64, "good": 65, "some": 66,
      "could": 67, "them": 68, "see": 69, "other": 70, "than": 71, "then": 72,
      "now": 73, "look": 74, "only": 75, "come": 76, "its": 77, "over": 78,
      "think": 79, "also": 80, "back": 81, "after": 82, "use": 83, "two": 84,
      "how": 85, "our": 86, "work": 87, "first": 88, "well": 89, "way": 90,
      "even": 91, "new": 92, "want": 93, "because": 94, "any": 95, "these": 96,
      "give": 97, "day": 98, "most": 99, "us": 100
    };
  }

  createTooltip() {
    this.tooltip = document.createElement('div');
    this.tooltip.className = 'erh-tooltip';
    this.tooltip.innerHTML = `
      <div class="erh-word-info">
        <div class="erh-word"></div>
        <div class="erh-phonetic"></div>
        <div class="erh-definition"></div>
        <div class="erh-translation"></div>
        <div class="erh-example"></div>
        <div class="erh-actions">
          <button class="erh-collect-btn">收藏</button>
          <button class="erh-ignore-btn">忽略</button>
        </div>
      </div>
    `;
    document.body.appendChild(this.tooltip);
    
    // 绑定按钮事件
    this.tooltip.querySelector('.erh-collect-btn').addEventListener('click', () => {
      this.collectCurrentWord();
    });
    
    this.tooltip.querySelector('.erh-ignore-btn').addEventListener('click', () => {
      this.ignoreCurrentWord();
    });
  }

  processPage() {
    if (!this.isEnabled) {
      console.log('[ERH] Helper is disabled');
      return;
    }
    
    console.log('[ERH] Processing page with vocabulary level:', this.vocabularyLevel);
    
    // 获取页面所有文本节点
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) => {
          const parent = node.parentElement;
          if (parent && (
            parent.tagName === 'SCRIPT' ||
            parent.tagName === 'STYLE' ||
            parent.tagName === 'NOSCRIPT' ||
            parent.classList.contains('erh-processed')
          )) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    const textNodes = [];
    let node;
    while (node = walker.nextNode()) {
      if (node.textContent.trim().length > 0) {
        textNodes.push(node);
      }
    }

    // 处理文本节点
    console.log('[ERH] Found', textNodes.length, 'text nodes to process');
    textNodes.forEach(node => this.processTextNode(node));
  }

  processTextNode(node) {
    const text = node.textContent;
    const words = this.extractWords(text);
    const difficultWords = words.filter(word => this.isDifficultWord(word));
    
    if (difficultWords.length > 0) {
      console.log(`[ERH] Found ${difficultWords.length} difficult words in text:`, difficultWords.slice(0, 5));
    }
    
    if (difficultWords.length === 0) return;
    
    const parent = node.parentElement;
    if (!parent) return;
    
    // 创建新的HTML内容
    let html = text;
    difficultWords.forEach(word => {
      const regex = new RegExp(`\\b(${word})\\b`, 'gi');
      html = html.replace(regex, (match) => {
        return `<span class="erh-highlight" data-word="${match.toLowerCase()}">${match}</span>`;
      });
    });
    
    // 替换节点内容
    const wrapper = document.createElement('span');
    wrapper.classList.add('erh-processed');
    wrapper.innerHTML = html;
    parent.replaceChild(wrapper, node);
    
    // 为高亮词汇添加事件监听
    wrapper.querySelectorAll('.erh-highlight').forEach(span => {
      span.addEventListener('mouseenter', (e) => this.showTooltip(e));
      span.addEventListener('mouseleave', () => this.hideTooltip());
      span.addEventListener('click', (e) => this.onWordClick(e));
    });
  }

  extractWords(text) {
    // 提取所有英文单词
    const words = text.match(/\b[a-zA-Z]+\b/g) || [];
    return [...new Set(words.map(w => w.toLowerCase()))];
  }

  isDifficultWord(word) {
    // 忽略太短的词
    if (word.length < 4) return false;
    
    // 忽略数字
    if (/^\d+$/.test(word)) return false;
    
    // 检查是否在已收藏或忽略列表中
    if (this.collectedWords.has(word)) return false;
    
    // 根据词频判断是否为生词
    const frequency = this.wordFrequencyData[word.toLowerCase()];
    
    // 调试日志
    if (word === 'rage' || word === 'bait' || word === 'disgusting' || word === 'harmless') {
      console.log(`[ERH] Word: ${word}, Frequency: ${frequency}, Level: ${this.vocabularyLevel}`);
    }
    
    if (!frequency) {
      // 不在词频表中，可能是生词
      return true;
    }
    
    // 根据用户词汇量级别判断
    return frequency > this.vocabularyLevel;
  }

  async showTooltip(event) {
    const target = event.target;
    const word = target.dataset.word;
    
    if (!word) return;
    
    // 获取翻译
    const wordInfo = await this.getWordInfo(word);
    
    // 更新提示框内容
    this.tooltip.querySelector('.erh-word').textContent = word;
    this.tooltip.querySelector('.erh-phonetic').textContent = wordInfo.phonetic || '';
    this.tooltip.querySelector('.erh-definition').textContent = wordInfo.definition || '';
    this.tooltip.querySelector('.erh-translation').textContent = wordInfo.translation || '';
    
    // 获取原句作为例句
    const sentence = this.extractSentence(target);
    this.tooltip.querySelector('.erh-example').textContent = sentence;
    
    // 定位提示框
    const rect = target.getBoundingClientRect();
    this.tooltip.style.display = 'block';
    this.tooltip.style.left = rect.left + 'px';
    this.tooltip.style.top = (rect.bottom + window.scrollY + 5) + 'px';
    
    // 保存当前单词信息
    this.currentWordInfo = {
      word,
      sentence,
      ...wordInfo
    };
  }

  hideTooltip() {
    if (this.tooltip) {
      this.tooltip.style.display = 'none';
    }
  }

  async getWordInfo(word) {
    // 检查缓存
    if (this.translationCache.has(word)) {
      return this.translationCache.get(word);
    }
    
    try {
      // 使用免费词典API
      const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${word}`);
      if (!response.ok) throw new Error('API request failed');
      
      const data = await response.json();
      const entry = data[0];
      
      const wordInfo = {
        phonetic: entry.phonetic || '',
        definition: entry.meanings?.[0]?.definitions?.[0]?.definition || '',
        translation: await this.translateToChinese(word)
      };
      
      // 缓存结果
      this.translationCache.set(word, wordInfo);
      return wordInfo;
    } catch (error) {
      console.error('Failed to get word info:', error);
      // 返回基础信息
      return {
        phonetic: '',
        definition: 'Definition not available',
        translation: await this.translateToChinese(word)
      };
    }
  }

  async translateToChinese(word) {
    // 首先尝试使用多个免费API
    const translationAPIs = [
      // 1. MyMemory API (无需key，每日1000词)
      async () => {
        try {
          const response = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(word)}&langpair=en|zh-CN`);
          if (response.ok) {
            const data = await response.json();
            if (data.responseData && data.responseData.translatedText) {
              console.log('[ERH] Translation from MyMemory:', data.responseData.translatedText);
              return data.responseData.translatedText;
            }
          }
        } catch (e) {
          console.log('[ERH] MyMemory API failed:', e);
        }
        return null;
      },
      
      // 2. Google Translate (通过代理，可能不稳定)
      async () => {
        try {
          const response = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN&dt=t&q=${encodeURIComponent(word)}`);
          if (response.ok) {
            const data = await response.json();
            if (data && data[0] && data[0][0] && data[0][0][0]) {
              console.log('[ERH] Translation from Google:', data[0][0][0]);
              return data[0][0][0];
            }
          }
        } catch (e) {
          console.log('[ERH] Google Translate failed:', e);
        }
        return null;
      }
    ];
    
    // 尝试每个API
    for (const apiCall of translationAPIs) {
      const result = await apiCall();
      if (result) return result;
    }
    
    // 内置常用词翻译库（离线备用）
    const commonTranslations = {
      'difficult': '困难的',
      'vocabulary': '词汇',
      'frequency': '频率',
      'example': '例子',
      'sentence': '句子',
      'translation': '翻译',
      'definition': '定义',
      'collect': '收集',
      'ignore': '忽略',
      'rage': '愤怒；狂怒',
      'bait': '诱饵；引诱',
      'provocative': '挑衅的；煽动性的',
      'inflammatory': '煽动性的；激动的',
      'discourse': '话语；论述',
      'engagement': '参与；互动',
      'deliberately': '故意地；蓄意地',
      'outrage': '愤怒；暴行',
      'manipulate': '操纵；控制',
      'amplify': '放大；增强',
      'divisive': '分裂的；引起分歧的',
      'phenomenon': '现象',
      'disgusting': '令人厌恶的',
      'harmless': '无害的',
      'prevalent': '普遍的；流行的',
      'increasingly': '越来越；日益',
      'methodology': '方法论',
      'paradigm': '范式；模式',
      'serendipitous': '偶然的；意外的',
      'juxtaposition': '并列；并置',
      'dichotomy': '二分法；对立',
      'epistemological': '认识论的',
      'contemporary': '当代的；同时代的',
      'fortuitous': '偶然的；幸运的',
      'systematic': '系统的；有条理的',
      'investigation': '调查；研究',
      'accommodate': '容纳；适应',
      'quintessential': '典型的；精髓的',
      'metamorphosis': '变形；变质',
      'ubiquitous': '无处不在的',
      'transcendental': '超越的；先验的',
      'idiosyncratic': '特殊的；特质的',
      'implementation': '实施；执行',
      'sophisticated': '复杂的；精密的'
    };
    
    // 先检查内置翻译
    const lowerWord = word.toLowerCase();
    if (commonTranslations[lowerWord]) {
      return commonTranslations[lowerWord];
    }
    
    // 尝试使用免费翻译API (Google Translate替代品)
    try {
      // 使用MyMemory翻译API（免费）
      const response = await fetch(`https://api.mymemory.translated.net/get?q=${word}&langpair=en|zh`);
      if (response.ok) {
        const data = await response.json();
        if (data.responseData && data.responseData.translatedText) {
          return data.responseData.translatedText;
        }
      }
    } catch (error) {
      console.log('[ERH] Translation API error:', error);
    }
    
    return '暂无翻译';
  }

  extractSentence(element) {
    // 获取包含该词的完整句子
    let parent = element.parentElement;
    while (parent && parent.tagName !== 'P' && parent.tagName !== 'DIV') {
      parent = parent.parentElement;
    }
    
    if (!parent) return '';
    
    const text = parent.textContent;
    const wordIndex = text.toLowerCase().indexOf(element.dataset.word);
    
    if (wordIndex === -1) return text.substring(0, 100) + '...';
    
    // 找到句子边界
    let start = text.lastIndexOf('.', wordIndex);
    start = start === -1 ? 0 : start + 1;
    
    let end = text.indexOf('.', wordIndex);
    end = end === -1 ? text.length : end + 1;
    
    return text.substring(start, end).trim();
  }

  collectCurrentWord() {
    if (!this.currentWordInfo) return;
    
    const wordData = {
      word: this.currentWordInfo.word,
      definition: this.currentWordInfo.definition,
      translation: this.currentWordInfo.translation,
      example: this.currentWordInfo.sentence,
      url: window.location.href,
      timestamp: Date.now()
    };
    
    // 保存到收藏
    this.collectedWords.set(wordData.word, wordData);
    
    // 同步到存储
    this.saveCollectedWords();
    
    // 发送消息到后台
    chrome.runtime.sendMessage({
      action: 'wordCollected',
      data: wordData
    });
    
    // 更新UI
    this.hideTooltip();
    this.updateWordHighlight(wordData.word, 'collected');
  }

  ignoreCurrentWord() {
    if (!this.currentWordInfo) return;
    
    const word = this.currentWordInfo.word;
    
    // 添加到忽略列表
    this.collectedWords.set(word, { ignored: true });
    
    // 同步到存储
    this.saveCollectedWords();
    
    // 更新UI
    this.hideTooltip();
    this.updateWordHighlight(word, 'ignored');
  }

  updateWordHighlight(word, status) {
    document.querySelectorAll(`[data-word="${word}"]`).forEach(element => {
      element.classList.remove('erh-highlight');
      element.classList.add(`erh-${status}`);
    });
  }

  async saveCollectedWords() {
    const wordsArray = Array.from(this.collectedWords.entries());
    await chrome.storage.local.set({ collectedWords: wordsArray });
  }

  observePageChanges() {
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === Node.TEXT_NODE) {
              this.processTextNode(node);
            } else if (node.nodeType === Node.ELEMENT_NODE) {
              const textNodes = node.querySelectorAll('*');
              textNodes.forEach(el => {
                if (!el.classList.contains('erh-processed')) {
                  const walker = document.createTreeWalker(
                    el,
                    NodeFilter.SHOW_TEXT,
                    null,
                    false
                  );
                  let textNode;
                  while (textNode = walker.nextNode()) {
                    this.processTextNode(textNode);
                  }
                }
              });
            }
          });
        }
      });
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  setupMessageListeners() {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      switch (request.action) {
        case 'toggleHelper':
          this.isEnabled = !this.isEnabled;
          if (this.isEnabled) {
            this.processPage();
          } else {
            this.clearHighlights();
          }
          sendResponse({ isEnabled: this.isEnabled });
          break;
          
        case 'updateVocabularyLevel':
          this.vocabularyLevel = request.level;
          this.clearHighlights();
          this.processPage();
          sendResponse({ success: true });
          break;
          
        case 'getCollectedWords':
          sendResponse({ words: Array.from(this.collectedWords.entries()) });
          break;
      }
    });
  }

  clearHighlights() {
    document.querySelectorAll('.erh-processed').forEach(element => {
      const text = element.textContent;
      const textNode = document.createTextNode(text);
      element.parentNode.replaceChild(textNode, element);
    });
  }

  onWordClick(event) {
    event.preventDefault();
    event.stopPropagation();
  }
}

// 确保在页面加载后初始化
if (typeof chrome !== 'undefined' && chrome.runtime) {
  console.log('[ERH] Content script loaded');
  const readingHelper = new EnglishReadingHelper();
} else {
  console.error('[ERH] Chrome runtime not available');
}

// Content Script - 修复性能问题版本

class EnglishReadingHelper {
  constructor() {
    this.vocabularyLevel = 2000; // 默认词汇量级别
    this.wordFrequencyData = null;
    this.collectedWords = new Map();
    this.translationCache = new Map();
    this.tooltip = null;
    this.isEnabled = true;
    this.isProcessing = false; // 防止重复处理
    this.observer = null; // 存储观察器引用
    
    this.init();
  }

  async init() {
    console.log('[ERH] Initializing English Reading Helper...');
    
    try {
      // 加载用户设置
      await this.loadUserSettings();
      
      // 加载词频数据
      await this.loadWordFrequencyData();
      
      // 创建提示框
      this.createTooltip();
      
      // 延迟处理页面
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
          this.safeProcessPage();
        });
      } else {
        setTimeout(() => this.safeProcessPage(), 500);
      }
      
      // 设置消息监听
      this.setupMessageListeners();
      
      console.log('[ERH] Initialization complete');
    } catch (error) {
      console.error('[ERH] Initialization failed:', error);
    }
  }

  async loadUserSettings() {
    try {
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
    } catch (error) {
      console.log('[ERH] Using default settings');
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
    // 基础高频词汇列表（前100个最常用词）
    return {
      "the": 1, "be": 2, "to": 3, "of": 4, "and": 5, "a": 6, "in": 7, "that": 8,
      "have": 9, "i": 10, "it": 11, "for": 12, "not": 13, "on": 14, "with": 15,
      "he": 16, "as": 17, "you": 18, "do": 19, "at": 20, "this": 21, "but": 22,
      "his": 23, "by": 24, "from": 25, "they": 26, "we": 27, "say": 28, "her": 29,
      "she": 30, "or": 31, "an": 32, "will": 33, "my": 34, "one": 35, "all": 36,
      "would": 37, "there": 38, "their": 39, "what": 40, "so": 41, "up": 42
    };
  }

  createTooltip() {
    // 避免重复创建
    if (this.tooltip) return;
    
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

  // 安全处理页面，避免性能问题
  safeProcessPage() {
    if (!this.isEnabled || this.isProcessing) {
      console.log('[ERH] Skipping page processing (disabled or already processing)');
      return;
    }
    
    this.isProcessing = true;
    console.log('[ERH] Processing page with vocabulary level:', this.vocabularyLevel);
    
    // 暂时停止观察器
    if (this.observer) {
      this.observer.disconnect();
    }
    
    try {
      // 限制处理的元素数量
      const maxElements = 100; // 最多处理100个文本节点
      let processedCount = 0;
      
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
              parent.classList.contains('erh-processed') ||
              parent.classList.contains('erh-tooltip')
            )) {
              return NodeFilter.FILTER_REJECT;
            }
            // 只处理有实际内容的文本节点
            if (node.textContent.trim().length < 20) {
              return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
          }
        }
      );

      const textNodes = [];
      let node;
      while (node = walker.nextNode()) {
        textNodes.push(node);
        processedCount++;
        if (processedCount >= maxElements) break;
      }

      console.log(`[ERH] Found ${textNodes.length} text nodes to process (max: ${maxElements})`);
      
      // 批量处理文本节点
      textNodes.forEach(node => {
        try {
          this.processTextNode(node);
        } catch (error) {
          console.error('[ERH] Error processing node:', error);
        }
      });
      
    } finally {
      this.isProcessing = false;
      // 设置简单的观察器（不再递归处理）
      this.setupSimpleObserver();
    }
  }

  processTextNode(node) {
    if (!node || !node.textContent) return;
    
    const text = node.textContent;
    const words = this.extractWords(text);
    const difficultWords = words.filter(word => this.isDifficultWord(word));
    
    if (difficultWords.length === 0) return;
    
    // 限制每个节点最多高亮10个词
    const wordsToHighlight = difficultWords.slice(0, 10);
    
    const parent = node.parentElement;
    if (!parent || parent.classList.contains('erh-processed')) return;
    
    // 创建新的HTML内容
    let html = text;
    wordsToHighlight.forEach(word => {
      const regex = new RegExp(`\\b(${word})\\b`, 'gi');
      html = html.replace(regex, (match) => {
        return `<span class="erh-highlight" data-word="${match.toLowerCase()}">${match}</span>`;
      });
    });
    
    // 只有在确实有改变时才替换
    if (html !== text) {
      const wrapper = document.createElement('span');
      wrapper.classList.add('erh-processed');
      wrapper.innerHTML = html;
      parent.replaceChild(wrapper, node);
      
      // 为高亮词汇添加事件监听
      wrapper.querySelectorAll('.erh-highlight').forEach(span => {
        span.addEventListener('mouseenter', (e) => this.showTooltip(e));
        span.addEventListener('mouseleave', () => this.hideTooltip());
      });
    }
  }

  extractWords(text) {
    // 提取所有英文单词（限制长度）
    const words = text.match(/\b[a-zA-Z]{4,20}\b/g) || [];
    return [...new Set(words.map(w => w.toLowerCase()))];
  }

  isDifficultWord(word) {
    // 忽略太短或太长的词
    if (word.length < 4 || word.length > 20) return false;
    
    // 忽略数字
    if (/^\d+$/.test(word)) return false;
    
    // 检查是否在已收藏或忽略列表中
    if (this.collectedWords.has(word)) return false;
    
    // 根据词频判断是否为生词
    const frequency = this.wordFrequencyData[word.toLowerCase()];
    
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
    
    if (!word || !this.tooltip) return;
    
    // 获取翻译（使用缓存）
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
    
    // 简化的翻译获取（避免阻塞）
    const wordInfo = {
      phonetic: '',
      definition: 'Loading...',
      translation: this.getLocalTranslation(word) || '加载中...'
    };
    
    // 缓存结果
    this.translationCache.set(word, wordInfo);
    
    // 异步获取更详细的翻译（不阻塞UI）
    this.fetchTranslationAsync(word);
    
    return wordInfo;
  }

  getLocalTranslation(word) {
    const translations = {
      'difficult': '困难的',
      'vocabulary': '词汇',
      'frequency': '频率',
      'example': '例子',
      'rage': '愤怒',
      'bait': '诱饵',
      'provocative': '挑衅的',
      'inflammatory': '煽动性的',
      'discourse': '话语',
      'engagement': '参与',
      'deliberately': '故意地',
      'phenomenon': '现象',
      'paradigm': '范式',
      'methodology': '方法论',
      'serendipitous': '偶然的',
      'juxtaposition': '并列',
      'dichotomy': '二分法',
      'epistemological': '认识论的',
      'contemporary': '当代的',
      'fortuitous': '偶然的'
    };
    
    return translations[word.toLowerCase()];
  }

  async fetchTranslationAsync(word) {
    // 异步获取翻译，不阻塞页面
    try {
      const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${word}`);
      if (response.ok) {
        const data = await response.json();
        const entry = data[0];
        
        const wordInfo = {
          phonetic: entry.phonetic || '',
          definition: entry.meanings?.[0]?.definitions?.[0]?.definition || '',
          translation: this.getLocalTranslation(word) || '暂无翻译'
        };
        
        // 更新缓存
        this.translationCache.set(word, wordInfo);
      }
    } catch (error) {
      // 静默失败，使用本地翻译
    }
  }

  extractSentence(element) {
    // 简化的句子提取
    const parent = element.closest('p, div, span');
    if (!parent) return '';
    
    const text = parent.textContent;
    return text.length > 150 ? text.substring(0, 150) + '...' : text;
  }

  // 简单的观察器，避免递归
  setupSimpleObserver() {
    // 不设置观察器，避免性能问题
    // 只在用户主动刷新时处理页面
  }

  collectCurrentWord() {
    if (!this.currentWordInfo) return;
    
    const wordData = {
      word: this.currentWordInfo.word,
      definition: this.currentWordInfo.definition,
      translation: this.currentWordInfo.translation || this.getLocalTranslation(this.currentWordInfo.word),
      example: this.currentWordInfo.sentence,
      url: window.location.href,
      timestamp: Date.now()
    };
    
    // 保存到收藏
    this.collectedWords.set(wordData.word, wordData);
    
    // 同步到存储
    this.saveCollectedWords();
    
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
    try {
      const wordsArray = Array.from(this.collectedWords.entries());
      await chrome.storage.local.set({ collectedWords: wordsArray });
    } catch (error) {
      console.error('[ERH] Failed to save words:', error);
    }
  }

  setupMessageListeners() {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      switch (request.action) {
        case 'toggleHelper':
          this.isEnabled = !this.isEnabled;
          if (this.isEnabled) {
            this.safeProcessPage();
          } else {
            this.clearHighlights();
          }
          sendResponse({ isEnabled: this.isEnabled });
          break;
          
        case 'updateVocabularyLevel':
          this.vocabularyLevel = request.level;
          this.clearHighlights();
          this.safeProcessPage();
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
      if (element.parentNode) {
        element.parentNode.replaceChild(textNode, element);
      }
    });
  }
}

// 确保在页面加载后初始化
if (typeof chrome !== 'undefined' && chrome.runtime) {
  console.log('[ERH] Content script loaded');
  const readingHelper = new EnglishReadingHelper();
} else {
  console.error('[ERH] Chrome runtime not available');
}

// Content Script - 修复性能问题版本

class EnglishReadingHelper {
  constructor() {
    this.vocabularyLevel = 6000; // 默认词汇量级别（适合母语者）
    this.wordFrequencyData = null;
    this.collectedWords = new Map();
    this.translationCache = new Map();
    this.tooltip = null;
    this.isEnabled = true;
    this.isProcessing = false; // 防止重复处理
    this.observer = null; // 存储观察器引用
    this.hideTooltipTimer = null; // 延迟隐藏定时器
    this.currentHoveredElement = null; // 当前悬停的元素
    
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
    
    // 鼠标进入tooltip时取消隐藏
    this.tooltip.addEventListener('mouseenter', () => {
      if (this.hideTooltipTimer) {
        clearTimeout(this.hideTooltipTimer);
        this.hideTooltipTimer = null;
      }
    });
    
    // 鼠标离开tooltip时延迟隐藏
    this.tooltip.addEventListener('mouseleave', () => {
      this.scheduleHideTooltip();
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
        span.addEventListener('mouseenter', (e) => this.handleWordMouseEnter(e));
        span.addEventListener('mouseleave', () => this.handleWordMouseLeave());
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
    if (word.length < 5 || word.length > 20) return false;
    
    // 忽略数字
    if (/^\d+$/.test(word)) return false;
    
    // 忽略常见后缀变形（避免高亮简单词的变形）
    const baseWord = word.toLowerCase()
      .replace(/ing$/, '')
      .replace(/ed$/, '')
      .replace(/s$/, '')
      .replace(/es$/, '')
      .replace(/ly$/, '')
      .replace(/er$/, '')
      .replace(/est$/, '');
    
    // 检查是否在已收藏或忽略列表中
    if (this.collectedWords.has(word)) return false;
    
    // 根据词频判断是否为生词
    const frequency = this.wordFrequencyData[word.toLowerCase()] || 
                     this.wordFrequencyData[baseWord];
    
    if (!frequency) {
      // 不在词频表中，可能是专有名词或生僻词
      // 只有长度>=7的词才考虑高亮
      return word.length >= 7;
    }
    
    // 根据用户词汇量级别判断
    // 词频数字越大 = 越不常用 = 越可能是生词
    return frequency > this.vocabularyLevel;
  }

  handleWordMouseEnter(event) {
    // 取消之前的隐藏定时器
    if (this.hideTooltipTimer) {
      clearTimeout(this.hideTooltipTimer);
      this.hideTooltipTimer = null;
    }
    
    this.currentHoveredElement = event.target;
    this.showTooltip(event);
  }
  
  handleWordMouseLeave() {
    // 延迟隐藏，给用户时间移动鼠标到tooltip
    this.scheduleHideTooltip();
  }
  
  scheduleHideTooltip() {
    // 300ms延迟，给用户足够时间移动鼠标
    this.hideTooltipTimer = setTimeout(() => {
      this.hideTooltip();
      this.hideTooltipTimer = null;
    }, 300);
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
    
    // 显示tooltip以获取其高度
    this.tooltip.style.display = 'block';
    this.tooltip.style.visibility = 'hidden';
    
    // 智能定位提示框
    this.positionTooltip(target);
    
    // 显示tooltip
    this.tooltip.style.visibility = 'visible';
    
    // 保存当前单词信息
    this.currentWordInfo = {
      word,
      sentence,
      ...wordInfo
    };
  }
  
  positionTooltip(target) {
    const rect = target.getBoundingClientRect();
    const tooltipRect = this.tooltip.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const scrollY = window.scrollY;
    
    // 默认向下显示的位置
    let top = rect.bottom + scrollY + 5;
    let left = rect.left;
    
    // 检查是否会超出屏幕底部
    const spaceBelow = viewportHeight - rect.bottom;
    const spaceAbove = rect.top;
    
    if (spaceBelow < tooltipRect.height + 10 && spaceAbove > tooltipRect.height + 10) {
      // 空间不足，向上显示
      top = rect.top + scrollY - tooltipRect.height - 5;
      this.tooltip.classList.add('erh-tooltip-above');
    } else {
      this.tooltip.classList.remove('erh-tooltip-above');
    }
    
    // 检查左右边界
    const viewportWidth = window.innerWidth;
    if (left + tooltipRect.width > viewportWidth - 10) {
      left = viewportWidth - tooltipRect.width - 10;
    }
    if (left < 10) {
      left = 10;
    }
    
    this.tooltip.style.left = left + 'px';
    this.tooltip.style.top = top + 'px';
  }

  hideTooltip() {
    if (this.tooltip) {
      this.tooltip.style.display = 'none';
      this.currentHoveredElement = null;
    }
  }

  async getWordInfo(word) {
    // 检查缓存
    if (this.translationCache.has(word)) {
      return this.translationCache.get(word);
    }
    
    // 1. 先检查本地词典（即时返回）
    const localTranslation = this.getLocalTranslation(word);
    
    if (localTranslation) {
      // 本地有翻译，直接返回
      const wordInfo = {
        phonetic: '',
        definition: this.getLocalDefinition(word) || '',
        translation: localTranslation
      };
      this.translationCache.set(word, wordInfo);
      return wordInfo;
    }
    
    // 2. 本地没有，尝试在线翻译（带超时）
    const wordInfo = {
      phonetic: '',
      definition: '正在加载英文释义...',
      translation: '正在翻译...'
    };
    
    // 先返回占位信息
    this.translationCache.set(word, wordInfo);
    
    // 异步获取完整信息（包括英文释义和翻译）
    this.fetchCompleteWordInfo(word, 3000);
    
    return wordInfo;
  }

  getLocalDefinition(word) {
    // 本地英文释义词典
    const definitions = {
      'include': 'to contain as part of a whole; to make part of',
      'included': 'contained as part of a whole',
      'behavior': 'the way in which one acts or conducts oneself',
      'behaviour': 'the way in which one acts or conducts oneself',
      'reshape': 'to shape or form differently; to reorganize',
      'reshaping': 'changing the shape or structure of something',
      'phenomenon': 'a fact or situation that is observed to exist',
      'paradigm': 'a typical example or pattern of something',
      'methodology': 'a system of methods used in a particular area',
      'discourse': 'written or spoken communication or debate',
      'engagement': 'the action of engaging or being engaged',
      'deliberately': 'consciously and intentionally; on purpose',
      'sophisticated': 'having a refined knowledge of culture and fashion',
      'comprehensive': 'complete; including all or nearly all elements',
      'fundamental': 'forming a necessary base or core; of central importance',
      'substantial': 'of considerable importance, size, or worth',
      'significant': 'sufficiently great or important to be worthy of attention',
      'contemporary': 'living or occurring at the same time',
      'unprecedented': 'never done or known before',
      'controversial': 'giving rise or likely to give rise to controversy',
      'ambiguous': 'open to more than one interpretation; not clear'
    };
    
    return definitions[word.toLowerCase()];
  }
  
  getLocalTranslation(word) {
    // 扩展的本地词典（500+常用词）
    const translations = {
      // 基础词汇
      'difficult': '困难的', 'vocabulary': '词汇', 'frequency': '频率', 'example': '例子',
      'sentence': '句子', 'translation': '翻译', 'definition': '定义', 'collect': '收集',
      'include': '包含；包括', 'included': '被包含的；包括在内的',
      'behavior': '行为；举止', 'behaviour': '行为；举止',
      'reshape': '重塑；改造', 'reshaping': '重塑；改造',
      
      // 新闻常用词
      'rage': '愤怒；狂怒', 'bait': '诱饵；引诱', 'provocative': '挑衅的；煽动性的',
      'inflammatory': '煽动性的', 'discourse': '话语；论述', 'engagement': '参与；互动',
      'deliberately': '故意地', 'outrage': '愤怒；暴行', 'manipulate': '操纵；控制',
      'amplify': '放大；增强', 'divisive': '分裂的', 'disgusting': '令人厌恶的',
      'harmless': '无害的', 'prevalent': '普遍的', 'increasingly': '越来越',
      
      // 学术词汇
      'phenomenon': '现象', 'paradigm': '范式；模式', 'methodology': '方法论',
      'serendipitous': '偶然的；意外的', 'juxtaposition': '并列；并置',
      'dichotomy': '二分法；对立', 'epistemological': '认识论的', 'contemporary': '当代的',
      'fortuitous': '偶然的；幸运的', 'systematic': '系统的', 'investigation': '调查；研究',
      'accommodate': '容纳；适应', 'quintessential': '典型的；精髓的',
      'metamorphosis': '变形；变质', 'ubiquitous': '无处不在的',
      'transcendental': '超越的', 'idiosyncratic': '特殊的', 'implementation': '实施；执行',
      'sophisticated': '复杂的；精密的', 'comprehensive': '全面的', 'fundamental': '基本的',
      'substantial': '大量的；实质的', 'significant': '重要的；显著的',
      'unprecedented': '前所未有的', 'controversial': '有争议的', 'paradoxical': '矛盾的',
      'ambiguous': '模糊的；含糊的',
      
      // 科技词汇
      'algorithm': '算法', 'artificial': '人工的', 'intelligence': '智能；智慧',
      'machine': '机器', 'learning': '学习', 'neural': '神经的', 'network': '网络',
      'data': '数据', 'model': '模型', 'training': '训练', 'prediction': '预测',
      'classification': '分类', 'regression': '回归', 'clustering': '聚类',
      'optimization': '优化', 'infrastructure': '基础设施',
      
      // 政治经济
      'government': '政府', 'political': '政治的', 'economic': '经济的',
      'crisis': '危机', 'president': '总统；总裁', 'minister': '部长；大臣',
      'parliament': '议会', 'election': '选举', 'campaign': '运动；活动',
      'policy': '政策', 'statement': '声明', 'official': '官员；官方的',
      'authority': '权威；当局', 'committee': '委员会',
      
      // 常见形容词
      'important': '重要的', 'different': '不同的', 'possible': '可能的',
      'available': '可用的', 'necessary': '必要的', 'similar': '相似的',
      'particular': '特定的', 'certain': '确定的', 'various': '各种各样的',
      'recent': '最近的', 'current': '当前的', 'previous': '以前的',
      'following': '接下来的', 'entire': '整个的', 'specific': '具体的',
      
      // 常见动词
      'include': '包括', 'provide': '提供', 'require': '需要', 'consider': '考虑',
      'suggest': '建议', 'develop': '发展', 'create': '创造', 'establish': '建立',
      'maintain': '维持', 'continue': '继续', 'increase': '增加', 'reduce': '减少',
      'improve': '改善', 'achieve': '实现', 'determine': '决定', 'identify': '识别',
      'recognize': '认识', 'realize': '意识到', 'understand': '理解', 'explain': '解释'
    };
    
    return translations[word.toLowerCase()];
  }

  async fetchCompleteWordInfo(word, timeout = 3000) {
    // 获取完整的单词信息（英文释义 + 中文翻译）
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    
    try {
      // 1. 先尝试获取英文释义（Free Dictionary API）
      let definition = '';
      let phonetic = '';
      
      try {
        const dictResponse = await fetch(
          `https://api.dictionaryapi.dev/api/v2/entries/en/${word}`,
          { signal: controller.signal }
        );
        
        if (dictResponse.ok) {
          const dictData = await dictResponse.json();
          const entry = dictData[0];
          phonetic = entry.phonetic || entry.phonetics?.[0]?.text || '';
          definition = entry.meanings?.[0]?.definitions?.[0]?.definition || '';
        }
      } catch (e) {
        console.log('[ERH] Dictionary API failed:', e.message);
      }
      
      // 2. 获取中文翻译
      let translation = '';
      
      // 尝试MyMemory
      try {
        const transResponse = await fetch(
          `https://api.mymemory.translated.net/get?q=${encodeURIComponent(word)}&langpair=en|zh-CN`,
          { signal: controller.signal }
        );
        
        if (transResponse.ok) {
          const transData = await transResponse.json();
          translation = transData.responseData?.translatedText || '';
        }
      } catch (e) {
        console.log('[ERH] MyMemory failed:', e.message);
      }
      
      // 如果MyMemory失败，尝试Google
      if (!translation) {
        try {
          const googleResponse = await fetch(
            `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN&dt=t&q=${encodeURIComponent(word)}`,
            { signal: controller.signal }
          );
          
          if (googleResponse.ok) {
            const googleData = await googleResponse.json();
            translation = googleData?.[0]?.[0]?.[0] || '';
          }
        } catch (e) {
          console.log('[ERH] Google Translate failed:', e.message);
        }
      }
      
      // 3. 更新缓存和UI
      const wordInfo = {
        phonetic: phonetic,
        definition: definition || '暂无英文释义',
        translation: translation || '暂无翻译'
      };
      
      this.translationCache.set(word, wordInfo);
      this.updateTooltipContent(word, wordInfo);
      
    } catch (error) {
      if (error.name === 'AbortError') {
        console.log('[ERH] Translation timeout for:', word);
        this.updateTooltipContent(word, {
          phonetic: '',
          definition: '加载超时',
          translation: '加载超时'
        });
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }
  
  updateTooltipContent(word, wordInfo) {
    // 更新提示框中的所有内容（如果当前显示的是这个词）
    if (this.currentWordInfo && this.currentWordInfo.word === word && this.tooltip) {
      const phoneticEl = this.tooltip.querySelector('.erh-phonetic');
      const definitionEl = this.tooltip.querySelector('.erh-definition');
      const translationEl = this.tooltip.querySelector('.erh-translation');
      
      if (phoneticEl && wordInfo.phonetic) {
        phoneticEl.textContent = wordInfo.phonetic;
      }
      if (definitionEl) {
        definitionEl.textContent = wordInfo.definition;
      }
      if (translationEl) {
        translationEl.textContent = wordInfo.translation;
      }
    }
  }

  async fetchTranslationWithTimeout(word, timeout = 3000) {
    // 带超时的翻译获取
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    
    try {
      // 尝试多个API源
      const apis = [
        // 1. MyMemory (快速，免费)
        async () => {
          const response = await fetch(
            `https://api.mymemory.translated.net/get?q=${encodeURIComponent(word)}&langpair=en|zh-CN`,
            { signal: controller.signal }
          );
          if (response.ok) {
            const data = await response.json();
            if (data.responseData?.translatedText) {
              return {
                translation: data.responseData.translatedText,
                source: 'MyMemory'
              };
            }
          }
          return null;
        },
        
        // 2. Google Translate (非官方)
        async () => {
          const response = await fetch(
            `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN&dt=t&q=${encodeURIComponent(word)}`,
            { signal: controller.signal }
          );
          if (response.ok) {
            const data = await response.json();
            if (data?.[0]?.[0]?.[0]) {
              return {
                translation: data[0][0][0],
                source: 'Google'
              };
            }
          }
          return null;
        }
      ];
      
      // 尝试第一个API
      for (const apiCall of apis) {
        try {
          const result = await apiCall();
          if (result) {
            // 更新缓存
            const wordInfo = {
              phonetic: '',
              definition: '',
              translation: result.translation
            };
            this.translationCache.set(word, wordInfo);
            
            // 更新当前显示的提示框
            this.updateTooltipTranslation(word, result.translation);
            
            clearTimeout(timeoutId);
            return;
          }
        } catch (e) {
          continue; // 尝试下一个API
        }
      }
      
      // 所有API都失败，显示默认消息
      this.updateTooltipTranslation(word, '翻译服务暂时不可用');
      
    } catch (error) {
      if (error.name === 'AbortError') {
        console.log('[ERH] Translation timeout for:', word);
        this.updateTooltipTranslation(word, '翻译超时');
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }
  
  updateTooltipTranslation(word, translation) {
    // 更新提示框中的翻译（如果当前显示的是这个词）
    if (this.currentWordInfo && this.currentWordInfo.word === word) {
      const translationEl = this.tooltip.querySelector('.erh-translation');
      if (translationEl) {
        translationEl.textContent = translation;
      }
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

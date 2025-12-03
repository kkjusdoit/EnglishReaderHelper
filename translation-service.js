// Translation Service - 多源翻译服务

class TranslationService {
  constructor() {
    this.apis = {
      mymemory: {
        name: 'MyMemory',
        url: 'https://api.mymemory.translated.net/get',
        free: true,
        limit: '1000 words/day'
      },
      libre: {
        name: 'LibreTranslate',
        url: 'https://translate.terraprint.co/translate',
        free: true,
        limit: 'unlimited'
      },
      baidu: {
        name: '百度翻译',
        url: 'https://fanyi-api.baidu.com/api/trans/vip/translate',
        free: false,
        limit: '50000 chars/month',
        needConfig: true
      }
    };
    
    // 从存储加载API配置
    this.loadConfig();
  }
  
  async loadConfig() {
    const result = await chrome.storage.local.get(['translationConfig']);
    this.config = result.translationConfig || {
      primaryAPI: 'mymemory',
      baiduAppId: '',
      baiduKey: '',
      azureKey: '',
      deeplKey: ''
    };
  }
  
  // 主翻译方法 - 自动切换API
  async translate(text, from = 'en', to = 'zh') {
    // 1. 尝试MyMemory (无需配置)
    try {
      const result = await this.translateWithMyMemory(text, from, to);
      if (result) return result;
    } catch (error) {
      console.log('[Translation] MyMemory failed:', error);
    }
    
    // 2. 尝试LibreTranslate
    try {
      const result = await this.translateWithLibre(text, from, to);
      if (result) return result;
    } catch (error) {
      console.log('[Translation] LibreTranslate failed:', error);
    }
    
    // 3. 尝试配置的付费API
    if (this.config.baiduAppId && this.config.baiduKey) {
      try {
        const result = await this.translateWithBaidu(text);
        if (result) return result;
      } catch (error) {
        console.log('[Translation] Baidu failed:', error);
      }
    }
    
    // 4. 返回本地词典
    return this.getLocalTranslation(text) || '暂无翻译';
  }
  
  // MyMemory翻译API (免费，无需key)
  async translateWithMyMemory(text, from = 'en', to = 'zh') {
    const langPair = `${from}|${to === 'zh' ? 'zh-CN' : to}`;
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${langPair}`;
    
    const response = await fetch(url);
    if (!response.ok) throw new Error('MyMemory API error');
    
    const data = await response.json();
    if (data.responseData && data.responseData.translatedText) {
      return {
        translation: data.responseData.translatedText,
        source: 'MyMemory'
      };
    }
    return null;
  }
  
  // LibreTranslate API (开源免费)
  async translateWithLibre(text, from = 'en', to = 'zh') {
    const response = await fetch('https://translate.terraprint.co/translate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        q: text,
        source: from,
        target: to === 'zh' ? 'zh' : to,
        format: 'text'
      })
    });
    
    if (!response.ok) throw new Error('LibreTranslate API error');
    
    const data = await response.json();
    if (data.translatedText) {
      return {
        translation: data.translatedText,
        source: 'LibreTranslate'
      };
    }
    return null;
  }
  
  // 百度翻译API
  async translateWithBaidu(text) {
    const appid = this.config.baiduAppId;
    const key = this.config.baiduKey;
    const salt = Date.now();
    const sign = this.MD5(appid + text + salt + key);
    
    const params = new URLSearchParams({
      q: text,
      from: 'en',
      to: 'zh',
      appid: appid,
      salt: salt,
      sign: sign
    });
    
    const response = await fetch(`https://fanyi-api.baidu.com/api/trans/vip/translate?${params}`);
    if (!response.ok) throw new Error('Baidu API error');
    
    const data = await response.json();
    if (data.trans_result && data.trans_result[0]) {
      return {
        translation: data.trans_result[0].dst,
        source: 'Baidu'
      };
    }
    return null;
  }
  
  // 简单的MD5实现（用于百度API签名）
  MD5(string) {
    // 这里应该使用真正的MD5库，暂时返回模拟值
    // 实际使用时需要引入crypto-js或类似库
    return btoa(string).substring(0, 32);
  }
  
  // 本地词典（离线翻译）
  getLocalTranslation(word) {
    const dictionary = {
      // 常用词汇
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
      'sophisticated': '复杂的；精密的',
      // 添加更多常用词...
      'algorithm': '算法',
      'artificial': '人工的；人造的',
      'intelligence': '智能；智慧',
      'machine': '机器；机械',
      'learning': '学习',
      'neural': '神经的',
      'network': '网络',
      'deep': '深度的；深的',
      'data': '数据',
      'model': '模型',
      'training': '训练',
      'prediction': '预测',
      'classification': '分类',
      'regression': '回归',
      'clustering': '聚类',
      'supervised': '有监督的',
      'unsupervised': '无监督的',
      'reinforcement': '强化；加强',
      'optimization': '优化',
      'gradient': '梯度',
      'descent': '下降',
      'backpropagation': '反向传播',
      'activation': '激活',
      'function': '函数；功能',
      'layer': '层',
      'convolutional': '卷积的',
      'recurrent': '循环的；递归的',
      'transformer': '变换器；转换器',
      'attention': '注意力',
      'embedding': '嵌入',
      'tokenization': '分词；标记化',
      'preprocessing': '预处理',
      'normalization': '归一化；标准化',
      'regularization': '正则化',
      'dropout': '丢弃；退出',
      'batch': '批；批次',
      'epoch': '轮次；时期',
      'validation': '验证',
      'testing': '测试',
      'accuracy': '准确率；精度',
      'precision': '精确率；精度',
      'recall': '召回率',
      'f1-score': 'F1分数',
      'confusion': '混淆；困惑',
      'matrix': '矩阵',
      'overfitting': '过拟合',
      'underfitting': '欠拟合',
      'hyperparameter': '超参数',
      'tuning': '调优；调整'
    };
    
    return dictionary[word.toLowerCase()] || null;
  }
}

// 导出给content.js使用
if (typeof module !== 'undefined' && module.exports) {
  module.exports = TranslationService;
}

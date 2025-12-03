# English Reading Helper 故障排除指南

## 🚨 常见问题与解决方案

### 1. 没有看到任何高亮

**检查清单：**
- [ ] 扩展是否已安装并启用？
- [ ] 当前页面是否有英文内容？
- [ ] 词汇量级别是否设置太高？

**解决步骤：**
1. 打开扩展弹窗，确认开关已开启
2. 将词汇量调到 1000-2000（更容易看到效果）
3. 刷新页面（Ctrl+R 或 Cmd+R）
4. 打开控制台查看是否有 [ERH] 开头的日志

### 2. 翻译不显示

**可能原因：**
- 网络连接问题
- API服务暂时不可用

**解决方法：**
- 鼠标悬停在高亮词汇上等待1-2秒
- 检查网络连接
- 扩展会自动切换到备用API

### 3. 某些网站不工作

**不支持的页面：**
- Chrome设置页面 (chrome://*)
- Chrome网上应用店
- PDF文件（需要PDF阅读器扩展）
- 受保护的银行/支付页面

**特殊网站处理：**
- **GitHub**: 可能需要刷新2次
- **Google Docs**: 需要在阅读模式下使用
- **YouTube**: 只在视频描述和评论中工作

### 4. 性能问题

**如果页面变慢：**
1. 减少识别的生词数量（提高词汇量级别）
2. 在设置中关闭"显示例句"
3. 对于超长文章，分段阅读

## 🎯 快速测试

### 测试页面
打开以下页面测试扩展是否正常工作：
1. **本地测试页**: `file:///Users/linkunkun/EnglishReadingHelper/test.html`
2. **CNN文章**: https://edition.cnn.com/
3. **BBC新闻**: https://www.bbc.com/news

### 测试词汇
这些词汇在默认设置下应该被高亮：
- phenomenon (现象)
- provocative (挑衅的)
- discourse (话语)
- engagement (参与)
- deliberately (故意地)

## 💡 使用技巧

### 最佳词汇量设置
- **初学者**: 1000-1500
- **中级**: 2000-3000
- **高级**: 4000-6000
- **专家**: 6000+

### 快捷操作
- **收藏单词**: 点击悬浮框的"收藏"按钮
- **忽略单词**: 点击"忽略"按钮，该词不再高亮
- **查看生词本**: 点击扩展图标 → "查看生词本"
- **导出单词**: 支持CSV、Anki、JSON格式

## 📊 验证扩展状态

在任何页面的控制台运行：

```javascript
// 检查扩展是否加载
if (typeof chrome !== 'undefined' && chrome.runtime) {
  console.log('✅ Chrome扩展API可用');
  
  // 检查高亮元素
  const highlights = document.querySelectorAll('.erh-highlight');
  console.log(`📌 找到 ${highlights.length} 个高亮单词`);
  
  // 检查提示框
  const tooltip = document.querySelector('.erh-tooltip');
  console.log(`💬 提示框状态: ${tooltip ? '已创建' : '未创建'}`);
} else {
  console.log('❌ 扩展未加载');
}
```

## 🔄 重新安装

如果问题持续，尝试重新安装：

1. 打开 `chrome://extensions/`
2. 找到 "English Reading Helper"
3. 点击"移除"
4. 重新加载扩展：
   - 点击"加载已解压的扩展程序"
   - 选择 `/Users/linkunkun/EnglishReadingHelper`
5. 刷新所有打开的网页

## 📧 获取帮助

如果问题未解决，检查：
1. Chrome版本是否最新
2. 是否有其他扩展冲突
3. 控制台是否有错误信息（红色文字）

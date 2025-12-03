# 免费翻译API服务

## 1. MyMemory Translation API
- **URL**: https://mymemory.translated.net/
- **限制**: 1000字/天 (匿名), 10000字/天 (免费注册)
- **无需API Key**: 直接使用
- **示例**: `https://api.mymemory.translated.net/get?q=hello&langpair=en|zh`

## 2. LibreTranslate
- **URL**: https://libretranslate.com/
- **限制**: 开源自托管，或使用公共实例
- **API Key**: 可选
- **公共实例**: 
  - https://translate.argosopentech.com/
  - https://translate.terraprint.co/

## 3. 百度翻译API
- **注册**: https://fanyi-api.baidu.com/
- **免费额度**: 
  - 标准版: 5万字符/月
  - 高级版: 100万字符/月（认证后）
- **获取步骤**:
  1. 注册百度账号
  2. 进入百度翻译开放平台
  3. 创建应用获取 APP ID 和密钥

## 4. 有道智云翻译
- **注册**: https://ai.youdao.com/
- **免费额度**: 新用户赠送100元体验金
- **获取步骤**:
  1. 注册有道智云账号
  2. 创建应用选择"文本翻译"
  3. 获取应用ID和密钥

## 5. Microsoft Translator (Azure)
- **注册**: https://azure.microsoft.com/services/cognitive-services/translator/
- **免费额度**: 200万字符/月
- **获取步骤**:
  1. 注册Azure账号（需要信用卡验证）
  2. 创建Translator资源
  3. 获取密钥和终结点

## 6. DeepL API
- **注册**: https://www.deepl.com/pro-api
- **免费额度**: 500,000字符/月
- **限制**: 仅支持部分语言对

## 推荐使用顺序
1. **MyMemory** - 无需注册，立即使用
2. **百度翻译** - 国内访问快，免费额度足够
3. **LibreTranslate** - 开源方案，可自托管

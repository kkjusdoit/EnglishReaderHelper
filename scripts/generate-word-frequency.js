// 生成扩展的词频数据
const fs = require('fs');

// 最常用的10000个英文单词及其频率
const wordFrequency = {};

// 1-1000: 最基础词汇
const basic1000 = [
  "the", "be", "to", "of", "and", "a", "in", "that", "have", "i",
  "it", "for", "not", "on", "with", "he", "as", "you", "do", "at",
  "this", "but", "his", "by", "from", "they", "we", "say", "her", "she",
  "or", "an", "will", "my", "one", "all", "would", "there", "their", "what",
  "so", "up", "out", "if", "about", "who", "get", "which", "go", "me",
  "when", "make", "can", "like", "time", "no", "just", "him", "know", "take",
  "people", "into", "year", "your", "good", "some", "could", "them", "see", "other",
  "than", "then", "now", "look", "only", "come", "its", "over", "think", "also",
  "back", "after", "use", "two", "how", "our", "work", "first", "well", "way",
  "even", "new", "want", "because", "any", "these", "give", "day", "most", "us",
  "is", "was", "are", "been", "has", "had", "were", "said", "did", "having",
  "may", "should", "could", "would", "might", "must", "shall", "can", "will", "being",
  "am", "does", "do", "did", "done", "going", "gone", "went", "come", "came",
  "see", "saw", "seen", "make", "made", "making", "take", "took", "taken", "get",
  "got", "gotten", "give", "gave", "given", "find", "found", "think", "thought", "tell",
  "told", "become", "became", "leave", "left", "feel", "felt", "put", "bring", "brought",
  "begin", "began", "begun", "keep", "kept", "hold", "held", "write", "wrote", "written",
  "stand", "stood", "hear", "heard", "let", "mean", "meant", "set", "meet", "met",
  "run", "ran", "pay", "paid", "sit", "sat", "speak", "spoke", "spoken", "lie",
  "lay", "lain", "lead", "led", "read", "rise", "rose", "risen", "grow", "grew"
];

// 添加基础词汇
basic1000.forEach((word, index) => {
  wordFrequency[word.toLowerCase()] = index + 1;
});

// 1001-3000: 常用词汇
const common2000 = [
  "man", "woman", "child", "person", "family", "friend", "house", "home", "place", "thing",
  "hand", "eye", "face", "head", "body", "life", "world", "school", "room", "door",
  "car", "water", "food", "money", "book", "name", "number", "word", "question", "answer",
  "problem", "idea", "reason", "story", "fact", "point", "group", "part", "side", "end",
  "case", "week", "month", "hour", "minute", "second", "morning", "night", "today", "yesterday",
  "tomorrow", "always", "never", "sometimes", "often", "usually", "maybe", "perhaps", "probably", "really",
  "very", "too", "quite", "rather", "almost", "enough", "little", "much", "many", "few",
  "several", "both", "each", "every", "another", "other", "same", "different", "next", "last",
  "long", "short", "high", "low", "big", "small", "large", "great", "old", "young",
  "new", "good", "bad", "right", "wrong", "true", "false", "real", "sure", "certain",
  "possible", "important", "special", "general", "particular", "certain", "clear", "easy", "hard", "difficult",
  "simple", "common", "whole", "full", "half", "open", "close", "free", "ready", "able",
  "strong", "weak", "hot", "cold", "warm", "cool", "dark", "light", "heavy", "soft",
  "hard", "fast", "slow", "quick", "early", "late", "near", "far", "away", "here",
  "there", "where", "when", "why", "how", "what", "which", "who", "whose", "whom",
  "yes", "no", "please", "thank", "sorry", "hello", "goodbye", "okay", "well", "fine",
  "nice", "kind", "happy", "sad", "angry", "afraid", "sorry", "glad", "proud", "sure",
  "call", "ask", "answer", "talk", "speak", "tell", "say", "show", "help", "try",
  "need", "want", "like", "love", "hate", "hope", "wish", "believe", "remember", "forget",
  "understand", "learn", "teach", "study", "read", "write", "listen", "watch", "look", "see"
];

common2000.forEach((word, index) => {
  if (!wordFrequency[word.toLowerCase()]) {
    wordFrequency[word.toLowerCase()] = 1001 + index;
  }
});

// 3001-5000: 中级词汇
const intermediate2000 = [
  "government", "company", "system", "service", "education", "community", "technology", "development",
  "research", "management", "international", "environment", "organization", "department", "university",
  "application", "structure", "analysis", "function", "process", "experience", "knowledge", "practice",
  "method", "theory", "principle", "concept", "approach", "strategy", "technique", "procedure",
  "mechanism", "framework", "model", "design", "plan", "project", "program", "policy", "law",
  "rule", "right", "power", "control", "change", "effect", "result", "cause", "reason",
  "purpose", "goal", "aim", "object", "subject", "matter", "issue", "topic", "theme",
  "area", "field", "domain", "sector", "industry", "market", "economy", "business", "trade",
  "product", "service", "quality", "value", "price", "cost", "benefit", "profit", "loss",
  "increase", "decrease", "growth", "decline", "rise", "fall", "improve", "reduce", "expand",
  "develop", "create", "produce", "build", "establish", "form", "organize", "manage", "operate",
  "maintain", "support", "provide", "offer", "supply", "deliver", "distribute", "sell", "buy",
  "include", "contain", "involve", "require", "need", "depend", "relate", "connect", "link",
  "associate", "combine", "join", "unite", "separate", "divide", "split", "break", "cut",
  "add", "remove", "replace", "exchange", "transfer", "move", "shift", "turn", "change",
  "transform", "convert", "adapt", "adjust", "modify", "alter", "vary", "differ", "distinguish",
  "compare", "contrast", "similar", "same", "equal", "equivalent", "identical", "different", "distinct",
  "unique", "special", "particular", "specific", "general", "common", "usual", "normal", "regular",
  "standard", "typical", "average", "ordinary", "simple", "complex", "complicated", "difficult", "easy",
  "hard", "tough", "strong", "weak", "powerful", "effective", "efficient", "successful", "useful"
];

intermediate2000.forEach((word, index) => {
  if (!wordFrequency[word.toLowerCase()]) {
    wordFrequency[word.toLowerCase()] = 3001 + index;
  }
});

// 5001-8000: 高级词汇
const advanced3000 = [
  "paradigm", "methodology", "phenomenon", "hypothesis", "correlation", "implementation",
  "optimization", "algorithm", "infrastructure", "sophisticated", "comprehensive", "fundamental",
  "substantial", "significant", "contemporary", "unprecedented", "controversial", "paradoxical",
  "ambiguous", "ubiquitous", "idiosyncratic", "serendipitous", "quintessential", "juxtaposition",
  "metamorphosis", "transcendental", "epistemological", "philosophical", "theoretical", "empirical",
  "analytical", "systematic", "comprehensive", "extensive", "intensive", "elaborate", "intricate",
  "complex", "sophisticated", "advanced", "progressive", "innovative", "revolutionary", "radical",
  "fundamental", "essential", "crucial", "critical", "vital", "significant", "substantial",
  "considerable", "notable", "remarkable", "extraordinary", "exceptional", "outstanding", "prominent",
  "distinguished", "renowned", "celebrated", "famous", "illustrious", "eminent", "prestigious",
  "influential", "powerful", "dominant", "prevailing", "prevalent", "widespread", "universal",
  "global", "international", "national", "regional", "local", "domestic", "foreign", "external",
  "internal", "inherent", "intrinsic", "extrinsic", "fundamental", "basic", "elementary", "primary",
  "secondary", "tertiary", "initial", "preliminary", "introductory", "advanced", "final", "ultimate",
  "absolute", "relative", "comparative", "superlative", "positive", "negative", "neutral", "objective",
  "subjective", "personal", "individual", "collective", "social", "cultural", "political", "economic",
  "financial", "commercial", "industrial", "agricultural", "technological", "scientific", "academic",
  "educational", "professional", "vocational", "technical", "practical", "theoretical", "abstract",
  "concrete", "tangible", "intangible", "visible", "invisible", "apparent", "obvious", "evident",
  "manifest", "implicit", "explicit", "direct", "indirect", "immediate", "gradual", "sudden"
];

advanced3000.forEach((word, index) => {
  if (!wordFrequency[word.toLowerCase()]) {
    wordFrequency[word.toLowerCase()] = 5001 + index;
  }
});

// 添加新闻相关词汇
const newsWords = {
  "rage": 4550, "bait": 3250, "oxford": 5550, "annual": 3850, "viral": 5250,
  "provocative": 6550, "engagement": 3950, "deliberately": 5850,
  "inflammatory": 7250, "outrage": 5150, "manipulate": 5650,
  "amplify": 5950, "divisive": 6850, "discourse": 7150,
  "crisis": 3100, "political": 2800, "economic": 3200, "investigation": 4200,
  "controversial": 5800, "president": 2500, "minister": 3300, "parliament": 4100,
  "election": 3400, "vote": 2900, "campaign": 3600, "policy": 3100,
  "statement": 3500, "official": 3200, "authority": 3800, "committee": 3900
};

Object.assign(wordFrequency, newsWords);

// 保存到JSON文件
const path = require('path');
const outputPath = path.join(__dirname, '../data/word-frequency.json');
fs.writeFileSync(outputPath, JSON.stringify(wordFrequency, null, 2));

console.log(`Generated word frequency data with ${Object.keys(wordFrequency).length} words`);
console.log(`Saved to: ${outputPath}`);
